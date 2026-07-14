import {createWriteStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync} from 'node:fs';
import https from 'node:https';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {modelRelPath, updateManifestEntry} from '../vite-model-cache-plugin.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const modelsDir = join(root, 'public', 'models');

const files = [
  {
    repoId: 'litert-community/resnet18',
    url: 'https://huggingface.co/litert-community/resnet18/resolve/main/resnet18.tflite',
    filename: 'resnet18.tflite',
    label: 'ResNet18 model',
  },
  {
    url: 'https://huggingface.co/datasets/huggingface/label-files/resolve/main/imagenet-1k-id2label.json',
    dest: join(root, 'public', 'imagenet-1k-id2label.json'),
    label: 'ImageNet labels',
  },
  {
    url: 'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&w=320&q=80',
    dest: join(root, 'public', 'sample.jpg'),
    label: 'Sample dog image',
  },
];

function readManifest() {
  const manifestPath = join(modelsDir, 'manifest.json');
  if (!existsSync(manifestPath)) return {};
  try {
    return JSON.parse(readFileSync(manifestPath, 'utf8'));
  } catch {
    return {};
  }
}

function syncManifestFromFile(dest, {repoId, filename, url, etag = '', size = 0}) {
  if (!repoId || !filename || !existsSync(dest)) return;
  const statSize = size || statSync(dest).size;
  updateManifestEntry(repoId, filename, {etag, size: statSize, url});
}

function download(url, dest, label, {repoId, filename} = {}) {
  return new Promise((resolve, reject) => {
    if (existsSync(dest)) {
      console.log(`${label} already exists, syncing manifest.`);
      syncManifestFromFile(dest, {repoId, filename, url});
      resolve();
      return;
    }

    mkdirSync(dirname(dest), {recursive: true});
    console.log(`Downloading ${label}...`);

    const parsed = new URL(url);
    const options = {
      hostname: parsed.hostname,
      path: `${parsed.pathname}${parsed.search}`,
      rejectUnauthorized: false,
      headers: {'User-Agent': 'LiteRT-js-demo/1.0'},
    };

    const request = https.get(options, (response) => {
      if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        const nextUrl = new URL(response.headers.location, url).href;
        download(nextUrl, dest, label, {repoId, filename}).then(resolve).catch(reject);
        return;
      }

      if (response.statusCode !== 200) {
        reject(new Error(`Failed to download ${label}: ${response.statusCode}`));
        return;
      }

      const etag = response.headers.etag ?? '';
      const size = Number(response.headers['content-length']) || 0;
      const file = createWriteStream(dest);
      response.pipe(file);
      file.on('finish', () => {
        file.close();
        syncManifestFromFile(dest, {repoId, filename, url, etag, size});
        console.log(`Saved ${label} to ${dest}`);
        resolve();
      });
      file.on('error', reject);
    });

    request.on('error', reject);
  });
}

for (const file of files) {
  if (file.repoId) {
    const dest = join(modelsDir, modelRelPath(file.repoId, file.filename));
    await download(file.url, dest, file.label, {
      repoId: file.repoId,
      filename: file.filename,
    });
  } else {
    await download(file.url, file.dest, file.label);
  }
}
