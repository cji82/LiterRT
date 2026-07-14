import {assetUrl} from './asset-url.js';
import {formatSizeTag} from './format-bytes.js';
import {isKnownUnsupportedModel} from './model-compat.js';
import {getTask} from './task-registry.js';

const HF_API = '/api/hf';

/** @type {{id: string, name: string, task: string, file: string | null, size?: number, downloads?: number}[]} */
export const FALLBACK_MODELS = [
  {id: 'litert-community/resnet18', name: 'ResNet18', task: 'image-classification', file: 'resnet18.tflite', size: 46_750_944},
  {id: 'litert-community/resnet34', name: 'ResNet34', task: 'image-classification', file: 'resnet34.tflite', size: 83_608_000},
  {id: 'litert-community/resnet50', name: 'ResNet50', task: 'image-classification', file: 'resnet50.tflite', size: 102_000_000},
  {id: 'litert-community/resnet101', name: 'ResNet101', task: 'image-classification', file: 'resnet101.tflite', size: 171_000_000},
  {id: 'litert-community/resnet152', name: 'ResNet152', task: 'image-classification', file: 'resnet152.tflite', size: 230_000_000},
  {
    id: 'litert-community/gemma-4-E2B-it-litert-lm',
    name: 'Gemma 4 E2B IT',
    task: 'text-generation',
    file: 'gemma-4-E2B-it-web.litertlm',
    size: 2_900_000_000,
  },
  {
    id: 'litert-community/gemma-4-E4B-it-litert-lm',
    name: 'Gemma 4 E4B IT',
    task: 'text-generation',
    file: 'gemma-4-E4B-it-web.litertlm',
    size: 5_500_000_000,
  },
];

/** LiteRT-LM Web에서 쓰는 웹 아티팩트 (`-web` / `Web` litertlm) */
export const LITERT_LM_WEB_MODELS = {
  'litert-community/gemma-4-E2B-it-litert-lm': 'gemma-4-E2B-it-web.litertlm',
  'litert-community/gemma-4-E4B-it-litert-lm': 'gemma-4-E4B-it-web.litertlm',
  'google/gemma-3n-E2B-it-litert-lm': 'gemma-3n-E2B-it-int4-Web.litertlm',
  'google/gemma-3n-E4B-it-litert-lm': 'gemma-3n-E4B-it-int4-Web.litertlm',
};

const LITERT_LM_WEB_FILES = LITERT_LM_WEB_MODELS;

export function isWebLitertLmFile(path = '') {
  return /-web\.litertlm$/i.test(path) || /Web\.litertlm$/i.test(path);
}

export function isLitertLmWebCompatible(entry) {
  if (!entry) return false;
  if (entry.webArtifact === false) return false;
  if (LITERT_LM_WEB_MODELS[entry.id]) return true;
  return isWebLitertLmFile(entry.file ?? '');
}

function inferCatalogTask(entry) {
  const id = entry.modelId ?? entry.id ?? '';
  const file = entry.file ?? '';
  if (entry.kind === 'llm' || entry.categories?.includes('web-llm-models')) {
    if (file.endsWith('.litertlm') || /litert-lm/i.test(id) || entry.task === 'text-generation') {
      // keep pipeline tag if present
    }
  }
  const explicit = entry.pipeline_tag ?? entry.task;
  if (explicit && explicit !== 'unknown') return explicit;

  if (file.endsWith('.litertlm') || /litert-lm/i.test(id)) {
    return 'text-generation';
  }

  return 'unknown';
}

function displayName(id) {
  return id.includes('/') ? id.split('/').slice(1).join('/') : id;
}

function normalizeGatedField(value) {
  if (value === true || value === 'manual' || value === 'auto') {
    return value === true ? 'manual' : value;
  }
  return false;
}

export function isGatedModel(entry) {
  const gated = entry?.gated;
  return gated === true || gated === 'manual' || gated === 'auto';
}

export function gatedLabel(entry) {
  if (!isGatedModel(entry)) return '공개 (로그인 불필요)';
  if (entry.gated === 'auto') return 'Gated (HF 토큰 필요)';
  return 'Gated (HF 로그인·동의·토큰 필요)';
}

function normalizeModel(entry) {
  const id = entry.modelId ?? entry.id;
  const categories = Array.isArray(entry.categories)
    ? entry.categories
    : entry.category
      ? [entry.category]
      : entry.kind === 'llm'
        ? ['web-llm-models']
        : entry.kind === 'classical'
          ? ['web-classical-models']
          : [];

  const model = {
    id,
    name: entry.name ?? displayName(id),
    task: entry.pipeline_tag ?? entry.task ?? 'unknown',
    file: entry.file ?? null,
    size: entry.size ?? 0,
    downloads: entry.downloads ?? 0,
    categories,
    category: entry.category ?? categories[0] ?? null,
    collection: entry.collection ?? null,
    kind: entry.kind ?? null,
    webArtifact: entry.webArtifact,
    gated: normalizeGatedField(entry.gated),
  };
  model.task = inferCatalogTask(model);
  if (model.webArtifact == null) {
    model.webArtifact =
      model.task === 'text-generation'
        ? isWebLitertLmFile(model.file ?? '')
        : Boolean(model.file?.endsWith('.tflite'));
  }
  return model;
}

export {formatSizeTag};

function scoreTflite(path) {
  const lower = path.toLowerCase();
  if (lower.includes('int8') || lower.includes('quant')) return 10;
  if (lower.includes('dynamic')) return 5;
  if (lower.includes('float16') || lower.includes('fp16')) return 3;
  return 0;
}

function preferTfliteFile(files) {
  return files
    .filter((f) => f.path.endsWith('.tflite'))
    .map((f) => f.path)
    .sort((a, b) => scoreTflite(a) - scoreTflite(b))[0] ?? null;
}

function preferLitertLmFile(files) {
  const litertlm = files.filter((f) => f.path.endsWith('.litertlm')).map((f) => f.path);
  return litertlm.find(isWebLitertLmFile) ?? null;
}

export function isCatalogRunnable(entry) {
  if (!entry) return false;
  if (isKnownUnsupportedModel(entry.id)) return false;
  if (entry.webArtifact === false) return false;

  // pipeline_tag 없는 오디오/비전 모델도 .tflite면 실행 시도
  if (!entry.task || entry.task === 'unknown') {
    const cats = entry.categories ?? [];
    const audioLike = cats.some((id) => id === 'audio' || id === 'asr');
    const visionLike = cats.some(
      (id) =>
        id === 'vision-models' ||
        id === 'web-classical-models' ||
        id === 'image-classification-models',
    );
    return Boolean((audioLike || visionLike) && entry.file?.endsWith('.tflite'));
  }

  const task = getTask(entry.task);
  if (task.status === 'unsupported' || task.runtime === 'none') return false;

  if (task.runtime === 'litert-lm') {
    return isLitertLmWebCompatible(entry);
  }

  return task.runtime === 'litert' && Boolean(entry.file?.endsWith('.tflite') || entry.webArtifact);
}

export function modelDownloadUrl(repoId, filename) {
  const encodedFile = String(filename)
    .split('/')
    .map((part) => encodeURIComponent(part))
    .join('/');
  // Vite/dev·preview에서 CORS 우회 프록시 (vite-hf-resolve-plugin)
  return `/api/hf-resolve/${repoId}/${encodedFile}`;
}

export function modelDownloadUrlDirect(repoId, filename) {
  return `https://huggingface.co/${repoId}/resolve/main/${encodeURIComponent(filename)}?download=true`;
}

function buildTfliteCandidates(repoId) {
  const short = repoId.split('/').pop() ?? '';
  const base = short.replace(/-LiteRT$/i, '');
  const underscored = base.replace(/-/g, '_').toLowerCase();
  const lowered = base.toLowerCase();
  return [...new Set([
    `${underscored}.tflite`,
    `${lowered}.tflite`,
    `${base}.tflite`,
    `${short}.tflite`,
    `${short.toLowerCase()}.tflite`,
    'model.tflite',
  ])];
}

async function probeRemoteFilename(repoId, filename) {
  try {
    const response = await fetch(modelDownloadUrl(repoId, filename), {method: 'HEAD'});
    return response.ok ? filename : null;
  } catch {
    return null;
  }
}

async function guessTfliteFile(repoId) {
  for (const candidate of buildTfliteCandidates(repoId)) {
    const hit = await probeRemoteFilename(repoId, candidate);
    if (hit) return hit;
  }
  return null;
}

function hfModelTreeUrl(repoId) {
  const [org, ...rest] = repoId.split('/');
  const model = rest.join('/');
  return `${HF_API}/models/${org}/${encodeURIComponent(model)}/tree/main`;
}

export function modelHubUrl(repoId) {
  return `https://huggingface.co/${repoId}`;
}

export async function fetchCatalog() {
  try {
    let models = null;
    let meta = {categories: [], sources: null};

    try {
      const local = await fetch(assetUrl('catalog.json'), {cache: 'no-cache'});
      if (local.ok) {
        const payload = await local.json();
        models = (payload.models ?? payload).map((entry) => normalizeModel(entry));
        meta = {
          categories: payload.categories ?? [],
          collectionIndex: payload.collectionIndex ?? null,
          source: payload.source ?? null,
        };
        console.info(
          `[catalog] ${meta.source ?? 'local'}: ${models.length} models · ${meta.categories.length} categories`,
        );
      }
    } catch {
      // ignore
    }

    if (!models?.length) {
      console.warn('[catalog] catalog.json 없음 — fallback 목록 사용');
      models = FALLBACK_MODELS.map((entry) =>
        normalizeModel({
          ...entry,
          categories: entry.task === 'text-generation' ? ['web-llm-models'] : ['vision-models'],
          webArtifact: true,
        }),
      );
      meta = {
        categories: [
          {
            id: 'vision-models',
            title: 'Vision models',
            description: 'Fallback vision models',
            url: 'https://huggingface.co/collections/litert-community/vision-models',
          },
          {
            id: 'web-llm-models',
            title: 'Web LLM Models',
            description: 'Fallback web LLM models',
            url: 'https://huggingface.co/collections/litert-community/web-llm-models',
          },
        ],
      };
    }

    for (const fb of FALLBACK_MODELS) {
      if (!models.some((m) => m.id === fb.id)) {
        models.push(
          normalizeModel({
            ...fb,
            categories: fb.task === 'text-generation' ? ['web-llm-models'] : ['vision-models'],
            webArtifact: true,
          }),
        );
      }
    }

    for (const model of models) {
      const fb = FALLBACK_MODELS.find((m) => m.id === model.id);
      if (fb?.file) model.file = fb.file;
      if (fb?.size) model.size = fb.size;
      if (LITERT_LM_WEB_FILES[model.id]) {
        model.file = LITERT_LM_WEB_FILES[model.id];
        model.webArtifact = true;
      }
    }

    return {models, meta};
  } catch (error) {
    console.warn('HF catalog fetch failed, using fallback list:', error);
    return {
      models: FALLBACK_MODELS.map((entry) =>
        normalizeModel({
          ...entry,
          categories: entry.task === 'text-generation' ? ['web-llm-models'] : ['vision-models'],
          webArtifact: true,
        }),
      ),
      meta: {categories: []},
    };
  }
}

export async function resolveModelFile(repoId, task) {
  const fb = FALLBACK_MODELS.find((m) => m.id === repoId);
  if (fb?.file) return fb.file;
  if (LITERT_LM_WEB_FILES[repoId]) return LITERT_LM_WEB_FILES[repoId];

  if (task !== 'text-generation') {
    const guessed = await guessTfliteFile(repoId);
    if (guessed) return guessed;
  }

  const response = await fetch(hfModelTreeUrl(repoId));
  if (!response.ok) {
    if (task !== 'text-generation') {
      const fallback = await guessTfliteFile(repoId);
      if (fallback) return fallback;
    }
    throw new Error(`모델 파일 목록 조회 실패: ${response.status}`);
  }
  const tree = await response.json();

  if (task === 'text-generation') {
    const file = preferLitertLmFile(tree);
    if (!file) throw new Error('`.litertlm` 파일을 찾을 수 없습니다. (웹용 `-web.litertlm` 필요)');
    return file;
  }

  const file = preferTfliteFile(tree);
  if (!file) throw new Error('`.tflite` 파일을 찾을 수 없습니다.');
  return file;
}

export function filterModels(models, {category = '', task = '', query = ''} = {}) {
  const q = query.trim().toLowerCase();
  const categoryId = category || task;
  return models.filter((model) => {
    if (categoryId) {
      const cats = model.categories?.length
        ? model.categories
        : model.category
          ? [model.category]
          : [];
      if (!cats.includes(categoryId) && model.task !== categoryId) return false;
    }
    if (!q) return true;
    return model.name.toLowerCase().includes(q) || model.id.toLowerCase().includes(q);
  });
}
