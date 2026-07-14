import {writeFileSync, mkdirSync, readFileSync, existsSync} from 'node:fs';
import https from 'node:https';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outPath = join(root, 'public', 'catalog.json');
const POOL = 16;
const CATALOG_SOURCE = 'hf-collections';

/** 플랫폼/데모/테스트 제외 — 주제 카테고리만 */
const EXCLUDE_CATEGORY_IDS = new Set([
  'android-models',
  'ios-models',
  'desktop-models',
  'google-tensor',
  'qualcomm',
  'demos',
  'chintan-test-collection',
]);

/** UI 표시 순서 */
const CATEGORY_ORDER = [
  'web-llm-models',
  'web-classical-models',
  'vision-models',
  'image-classification-models',
  'audio',
  'asr',
  'genai',
  'multi-modality-models',
  'gemma-family',
  'qwen-family',
  'community-contribution',
];

const FALLBACK_SIZES = {
  'litert-community/resnet18': {file: 'resnet18.tflite', size: 46_750_944},
  'litert-community/resnet34': {file: 'resnet34.tflite', size: 83_608_000},
  'litert-community/resnet50': {file: 'resnet50.tflite', size: 102_000_000},
  'litert-community/resnet101': {file: 'resnet101.tflite', size: 171_000_000},
  'litert-community/resnet152': {file: 'resnet152.tflite', size: 230_000_000},
  'litert-community/gemma-4-E2B-it-litert-lm': {
    file: 'gemma-4-E2B-it-web.litertlm',
    size: 2_900_000_000,
  },
  'litert-community/gemma-4-E4B-it-litert-lm': {
    file: 'gemma-4-E4B-it-web.litertlm',
    size: 5_500_000_000,
  },
};

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const request = https.get(
      {
        hostname: parsed.hostname,
        path: `${parsed.pathname}${parsed.search}`,
        rejectUnauthorized: false,
        headers: {'User-Agent': 'LiteRT-js-demo/1.0'},
      },
      (response) => {
        if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
          fetchJson(new URL(response.headers.location, url).href).then(resolve).catch(reject);
          return;
        }
        if (response.statusCode !== 200) {
          reject(new Error(`HTTP ${response.statusCode} for ${url}`));
          return;
        }
        const chunks = [];
        response.on('data', (chunk) => chunks.push(chunk));
        response.on('end', () => {
          try {
            resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
          } catch (error) {
            reject(error);
          }
        });
      },
    );
    request.on('error', reject);
  });
}

function headResolve(repoId, filename) {
  return new Promise((resolve) => {
    const path = `/${repoId}/resolve/main/${encodeURIComponent(filename)}`;
    const request = https.request(
      {
        hostname: 'huggingface.co',
        path,
        method: 'HEAD',
        rejectUnauthorized: false,
        headers: {'User-Agent': 'LiteRT-js-demo/1.0'},
      },
      (response) => {
        if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
          headUrl(new URL(response.headers.location, 'https://huggingface.co').href).then(resolve);
          return;
        }
        if (response.statusCode !== 200) {
          resolve(0);
          return;
        }
        const size = Number(response.headers['content-length']) || 0;
        resolve(size >= 1024 ? size : 0);
      },
    );
    request.on('error', () => resolve(0));
    request.end();
  });
}

function headUrl(url) {
  return new Promise((resolve) => {
    const parsed = new URL(url);
    const request = https.request(
      {
        hostname: parsed.hostname,
        path: `${parsed.pathname}${parsed.search}`,
        method: 'HEAD',
        rejectUnauthorized: false,
        headers: {'User-Agent': 'LiteRT-js-demo/1.0'},
      },
      (response) => {
        if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
          headUrl(new URL(response.headers.location, url).href).then(resolve);
          return;
        }
        if (response.statusCode !== 200) {
          resolve(0);
          return;
        }
        const size = Number(response.headers['content-length']) || 0;
        resolve(size >= 1024 ? size : 0);
      },
    );
    request.on('error', () => resolve(0));
    request.end();
  });
}

function scoreTflite(path) {
  const lower = path.toLowerCase();
  if (lower.includes('int8') || lower.includes('quant')) return 10;
  if (lower.includes('dynamic')) return 5;
  if (lower.includes('float16') || lower.includes('fp16')) return 3;
  return 0;
}

function isWebLitertLm(path) {
  return /-web\.litertlm$/i.test(path) || /Web\.litertlm$/i.test(path);
}

/** `litert-community/audio-6a5497da...` → `audio` */
function categoryIdFromSlug(slug) {
  const short = String(slug).replace(/^[^/]+\//, '');
  return short.replace(/-[0-9a-f]{8,}$/i, '');
}

/** false | 'manual' | 'auto' | true → 카탈로그용 값 */
function normalizeGated(value) {
  if (value === true || value === 'manual' || value === 'auto') return value === true ? 'manual' : value;
  return false;
}

function isGatedValue(value) {
  return value === true || value === 'manual' || value === 'auto';
}

async function listOwnerCollections(owner) {
  const all = [];
  let last = null;
  for (let page = 0; page < 10; page += 1) {
    const url =
      `https://huggingface.co/api/collections?owner=${encodeURIComponent(owner)}&limit=50` +
      (last ? `&last=${encodeURIComponent(last)}` : '');
    const batch = await fetchJson(url);
    if (!batch.length) break;
    all.push(...batch);
    last = batch[batch.length - 1].slug;
    if (batch.length < 50) break;
  }
  return all;
}

async function expandCollection(slug, depth = 0) {
  const data = await fetchJson(`https://huggingface.co/api/collections/${slug}`);
  const items = data.items ?? [];
  const models = [];

  for (const item of items) {
    if (item.type === 'model' && item.id) {
      models.push({
        id: item.id,
        pipeline_tag: item.pipeline_tag ?? null,
        downloads: item.downloads ?? 0,
        gated: normalizeGated(item.gated),
      });
    } else if (item.type === 'collection' && item.slug && depth < 2) {
      models.push(...(await expandCollection(item.slug, depth + 1)));
    }
  }

  return models;
}

async function fetchTreeFiles(repoId) {
  const [org, ...rest] = repoId.split('/');
  const model = rest.join('/');
  const tree = await fetchJson(
    `https://huggingface.co/api/models/${org}/${encodeURIComponent(model)}/tree/main`,
  );
  return tree.map((item) => item.path);
}

function pickArtifact(files, task) {
  if (task === 'text-generation' || /litert-lm/i.test(task ?? '')) {
    const litertlm = files.filter((f) => f.endsWith('.litertlm'));
    const web = litertlm.find(isWebLitertLm);
    if (web) return {file: web, webArtifact: true};
    return {file: null, webArtifact: false};
  }

  const tflites = files.filter((f) => f.endsWith('.tflite'));
  const file = tflites.sort((a, b) => scoreTflite(a) - scoreTflite(b))[0] ?? null;
  return {file, webArtifact: Boolean(file)};
}

function inferTask(entry) {
  const explicit = entry.pipeline_tag ?? entry.task;
  if (explicit && explicit !== 'unknown') return explicit;
  if (entry.file?.endsWith('.litertlm') || /litert-lm/i.test(entry.id ?? '')) {
    return 'text-generation';
  }
  if (entry.categories?.includes('web-llm-models') || entry.categories?.includes('genai')) {
    if (/litert-lm|gemma|qwen|llama|instruct/i.test(entry.id ?? '')) return 'text-generation';
  }
  return 'unknown';
}

function displayName(id) {
  return id.includes('/') ? id.split('/').slice(1).join('/') : id;
}

async function resolveAsset(entry) {
  const fb = FALLBACK_SIZES[entry.id];
  if (fb) return {...fb, webArtifact: true};

  try {
    const files = await fetchTreeFiles(entry.id);
    const picked = pickArtifact(files, entry.task);
    if (!picked.file) return {file: null, size: 0, webArtifact: false};
    const size = await headResolve(entry.id, picked.file);
    return {file: picked.file, size, webArtifact: picked.webArtifact};
  } catch {
    return {file: null, size: 0, webArtifact: false};
  }
}

async function mapPool(items, limit, fn) {
  const results = new Array(items.length);
  let index = 0;
  async function worker() {
    while (index < items.length) {
      const i = index++;
      results[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({length: limit}, () => worker()));
  return results;
}

function loadCachedCatalog() {
  if (!existsSync(outPath)) return null;
  try {
    const cached = JSON.parse(readFileSync(outPath, 'utf8'));
    if (cached.source !== CATALOG_SOURCE) return null;
    if (!cached.models?.length || !cached.categories?.length) return null;
    return cached;
  } catch {
    return null;
  }
}

function writeCatalog(categories, models) {
  mkdirSync(dirname(outPath), {recursive: true});
  writeFileSync(
    outPath,
    JSON.stringify(
      {
        source: CATALOG_SOURCE,
        owner: 'litert-community',
        collectionIndex: 'https://huggingface.co/litert-community/collections',
        fetchedAt: new Date().toISOString(),
        categoryCount: categories.length,
        count: models.length,
        categories,
        models,
      },
      null,
      2,
    ),
  );
  const runnable = models.filter((m) => m.webArtifact).length;
  console.log(
    `Wrote collection catalog: ${categories.length} categories, ${models.length} models (${runnable} web artifacts)`,
  );
}

const force = process.argv.includes('--force') || process.argv.includes('--meta');
const cached = loadCachedCatalog();

if (!force && cached) {
  console.log(
    `Using cached collection catalog (${cached.categories.length} categories, ${cached.models.length} models). Pass --force or --meta to refresh.`,
  );
  process.exit(0);
}

console.log('Fetching litert-community collections...');
const rawCollections = await listOwnerCollections('litert-community');
const categories = [];

for (const item of rawCollections) {
  const id = categoryIdFromSlug(item.slug);
  if (EXCLUDE_CATEGORY_IDS.has(id)) {
    console.log(`  skip ${id}`);
    continue;
  }
  categories.push({
    id,
    slug: item.slug,
    title: item.title || id,
    description: (item.description || '').trim(),
    url: `https://huggingface.co/collections/litert-community/${id}`,
    position: CATEGORY_ORDER.indexOf(id),
  });
}

categories.sort((a, b) => {
  const ap = a.position < 0 ? 999 : a.position;
  const bp = b.position < 0 ? 999 : b.position;
  if (ap !== bp) return ap - bp;
  return a.title.localeCompare(b.title);
});

const byId = new Map();

for (const category of categories) {
  console.log(`  ${category.id}: ${category.title}`);
  const items = await expandCollection(category.slug);
  console.log(`    → ${items.length} models`);
  for (const item of items) {
    let model = byId.get(item.id);
    if (!model) {
      model = {
        id: item.id,
        name: displayName(item.id),
        task: item.pipeline_tag ?? 'unknown',
        file: null,
        size: 0,
        downloads: item.downloads ?? 0,
        categories: [],
        webArtifact: false,
        gated: normalizeGated(item.gated),
      };
      byId.set(item.id, model);
    }
    if (!model.categories.includes(category.id)) model.categories.push(category.id);
    if (item.pipeline_tag && model.task === 'unknown') model.task = item.pipeline_tag;
    model.downloads = Math.max(model.downloads ?? 0, item.downloads ?? 0);
    if (isGatedValue(item.gated) || model.gated == null) {
      model.gated = normalizeGated(item.gated ?? model.gated);
    }
  }
}

let models = [...byId.values()];
for (const model of models) {
  if (model.gated == null) model.gated = false;
  model.task = inferTask(model);
  model.categories.sort((a, b) => {
    const ap = CATEGORY_ORDER.indexOf(a);
    const bp = CATEGORY_ORDER.indexOf(b);
    return (ap < 0 ? 999 : ap) - (bp < 0 ? 999 : bp);
  });
  model.category = model.categories[0] ?? null;
}

if (cached?.models) {
  const cachedById = new Map(cached.models.map((entry) => [entry.id, entry]));
  for (const model of models) {
    const prev = cachedById.get(model.id);
    if (!prev) continue;
    if (prev.file) model.file = prev.file;
    if (prev.size >= 1024) model.size = prev.size;
    if (prev.webArtifact) model.webArtifact = true;
  }
}

if (process.argv.includes('--meta')) {
  console.log('Meta-only refresh (skip asset resolve)');
  models.sort((a, b) => (b.downloads ?? 0) - (a.downloads ?? 0));
  writeCatalog(categories, models);
  process.exit(0);
}

const needsAsset = models.filter((model) => !model.file || !model.size);
console.log(`Resolving artifacts for ${needsAsset.length}/${models.length} models...`);

let done = 0;
await mapPool(needsAsset, POOL, async (model) => {
  const asset = await resolveAsset(model);
  if (asset.file) model.file = asset.file;
  if (asset.size) model.size = asset.size;
  model.webArtifact = Boolean(asset.webArtifact);
  model.task = inferTask(model);
  done += 1;
  if (done % 30 === 0 || done === needsAsset.length) {
    console.log(`Resolved ${done}/${needsAsset.length}`);
  }
});

for (const model of models) {
  if (model.file && (isWebLitertLm(model.file) || model.file.endsWith('.tflite'))) {
    model.webArtifact = true;
  }
  // LLM without web artifact stays listed but not runnable
  if (model.task === 'text-generation' && model.file && !isWebLitertLm(model.file)) {
    model.webArtifact = false;
  }
}

models.sort((a, b) => (b.downloads ?? 0) - (a.downloads ?? 0));
writeCatalog(categories, models);
