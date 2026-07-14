import {formatBytes} from './format-bytes.js';
import {assetUrl} from './asset-url.js';
import {modelDownloadUrl, resolveModelFile} from './hf-catalog.js';

const manifestCache = {data: null, at: 0};
const MANIFEST_TTL_MS = 30_000;

export function repoToSlug(repoId) {
  return repoId.replace(/\//g, '__');
}

export function modelLocalUrl(repoId, filename) {
  return assetUrl(`models/${repoToSlug(repoId)}/${filename}`);
}

function manifestUrl() {
  return assetUrl('models/manifest.json');
}

export function modelManifestKey(repoId, filename) {
  return `${repoId}/${filename}`;
}

async function loadManifest() {
  if (manifestCache.data && Date.now() - manifestCache.at < MANIFEST_TTL_MS) {
    return manifestCache.data;
  }
  try {
    const response = await fetch(manifestUrl(), {cache: 'no-cache'});
    if (response.ok) {
      manifestCache.data = await response.json();
      manifestCache.at = Date.now();
      return manifestCache.data;
    }
  } catch {
    // ignore
  }
  manifestCache.data = {};
  manifestCache.at = Date.now();
  return manifestCache.data;
}

async function probeRemote(url) {
  const response = await fetch(url, {method: 'HEAD'});
  if (!response.ok) throw new Error(`원격 모델 확인 실패: ${response.status}`);
  return {
    etag: response.headers.get('etag') ?? '',
    size: Number(response.headers.get('content-length')) || 0,
  };
}

async function probeLocal(url) {
  const response = await fetch(url, {method: 'HEAD'});
  if (!response.ok) return null;
  return {
    ok: true,
    size: Number(response.headers.get('content-length')) || 0,
  };
}

function shouldUseLocalCache(local, cached, remoteMeta) {
  if (!local?.ok || !cached?.size) return false;

  const localSize = local.size || cached.size;
  if (localSize !== cached.size) return false;

  if (cached.etag && remoteMeta.etag) {
    return cached.etag === remoteMeta.etag;
  }

  if (remoteMeta.size > 0 && cached.size !== remoteMeta.size) {
    return false;
  }

  return true;
}

async function loadLocalBuffer(url, expectedSize, onProgress, meta) {
  onProgress?.(0.2, '로컬 파일 읽는 중…', meta);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`로컬 로드 실패: ${response.status}`);
  }

  const buffer = new Uint8Array(await response.arrayBuffer());
  if (expectedSize > 0 && buffer.byteLength !== expectedSize) {
    throw new Error(
      `로컬 파일 크기 불일치 (${formatBytes(buffer.byteLength)} / ${formatBytes(expectedSize)})`,
    );
  }

  onProgress?.(1, `로컬 로드 완료 (${formatBytes(buffer.byteLength)})`, meta);
  return buffer;
}

async function downloadWithProgress(url, onProgress) {
  let response;
  try {
    response = await fetch(url);
  } catch (error) {
    throw new Error(`다운로드 네트워크 오류: ${error.message}`);
  }
  if (!response.ok) {
    const hint =
      response.status === 404
        ? ' (파일 없음 — 카탈로그 file 이름 확인)'
        : response.status === 401 || response.status === 403
          ? ' (gated 모델 — .env에 HF_TOKEN 넣고 서버 재시작, 모델 페이지 Access 동의 필요)'
          : '';
    throw new Error(`다운로드 실패: ${response.status}${hint}`);
  }

  const total = Number(response.headers.get('content-length')) || 0;
  const etag = response.headers.get('etag') ?? '';
  if (!response.body) {
    const buffer = new Uint8Array(await response.arrayBuffer());
    onProgress?.({loaded: buffer.byteLength, total: buffer.byteLength, etag});
    return {buffer, etag, size: buffer.byteLength};
  }

  const reader = response.body.getReader();
  const chunks = [];
  let loaded = 0;

  while (true) {
    const {done, value} = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    onProgress?.({loaded, total, etag});
  }

  const buffer = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    buffer.set(chunk, offset);
    offset += chunk.length;
  }

  return {buffer, etag, size: loaded};
}

async function saveToModelsFolder(repoId, filename, buffer, meta) {
  const relPath = `${repoToSlug(repoId)}/${filename}`;
  try {
    const response = await fetch(assetUrl('api/models/save'), {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-Model-Path': relPath,
        'X-Model-Repo': repoId,
        'X-Model-Etag': meta.etag ?? '',
        'X-Model-Size': String(meta.size ?? buffer.byteLength),
        'X-Model-Url': meta.url ?? '',
      },
      body: buffer,
    });
    if (response.ok) {
      manifestCache.data = null;
    }
  } catch (error) {
    console.warn('models/ 폴더 저장 실패 (dev 서버에서만 가능):', error);
  }
}

/**
 * 로드 순서: public/models/ (버전 동일) → HF 다운로드 → models/ 저장
 */
export async function acquireModelBuffer(entry, onProgress) {
  const filename = entry.file ?? (await resolveModelFile(entry.id, entry.task));
  entry.file = filename;

  const localUrl = modelLocalUrl(entry.id, filename);
  const remoteUrl = modelDownloadUrl(entry.id, filename);
  const manifestKey = modelManifestKey(entry.id, filename);
  const manifest = await loadManifest();
  const cached = manifest[manifestKey];

  let remoteMeta = null;
  try {
    remoteMeta = await probeRemote(remoteUrl);
  } catch {
    remoteMeta = {etag: '', size: 0};
  }

  const local = await probeLocal(localUrl);
  const useCache = shouldUseLocalCache(local, cached, remoteMeta);

  if (useCache) {
    const meta = {source: 'local'};
    console.info(`[model] 로컬 파일 사용: ${localUrl}`);
    try {
      return await loadLocalBuffer(localUrl, cached.size, onProgress, meta);
    } catch (error) {
      console.warn('로컬 모델 로드 실패, 원격 다운로드로 전환:', error);
    }
  }

  const downloadMeta = {source: 'download'};
  console.info(`[model] Hugging Face 다운로드: ${remoteUrl}`);
  onProgress?.(
    0.02,
    cached && !local?.ok
      ? `${filename} 로컬 파일 없음 — 재다운로드`
      : `${entry.name} 다운로드 중…`,
    downloadMeta,
  );

  const {buffer, etag, size} = await downloadWithProgress(remoteUrl, ({loaded, total, etag: liveEtag}) => {
    const expected = total || remoteMeta.size || 1;
    const ratio = total > 0 ? loaded / total : Math.min(loaded / expected, 0.95);
    onProgress?.(
      ratio,
      total > 0
        ? `${formatBytes(loaded)} / ${formatBytes(total)}`
        : `${formatBytes(loaded)} 다운로드 중…`,
      downloadMeta,
    );
    if (liveEtag) remoteMeta.etag = liveEtag;
  });

  await saveToModelsFolder(entry.id, filename, buffer, {
    etag: etag || remoteMeta.etag,
    size: size || buffer.byteLength,
    url: remoteUrl,
  });

  onProgress?.(1, `models/에 저장 완료 (${filename})`, downloadMeta);
  return buffer;
}

export async function acquireModelBlob(entry, onProgress) {
  const buffer = await acquireModelBuffer(entry, onProgress);
  return new Blob([buffer]);
}
