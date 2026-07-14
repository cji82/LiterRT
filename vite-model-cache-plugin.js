import {createWriteStream, existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const modelsRoot = join(root, 'public', 'models');
const manifestPath = join(modelsRoot, 'manifest.json');

function readManifest() {
  if (!existsSync(manifestPath)) return {};
  try {
    return JSON.parse(readFileSync(manifestPath, 'utf8'));
  } catch {
    return {};
  }
}

function writeManifest(manifest) {
  mkdirSync(modelsRoot, {recursive: true});
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
}

export function modelCachePlugin() {
  return {
    name: 'model-cache',
    configureServer(server) {
      server.middlewares.use('/api/models/save', (req, res) => {
        if (req.method !== 'PUT') {
          res.statusCode = 405;
          res.end('Method Not Allowed');
          return;
        }

        const relPath = req.headers['x-model-path'];
        const etag = req.headers['x-model-etag'] ?? '';
        const size = req.headers['x-model-size'] ?? '';
        const repoId = req.headers['x-model-repo'] ?? '';
        const url = req.headers['x-model-url'] ?? '';

        if (!relPath || relPath.includes('..')) {
          res.statusCode = 400;
          res.end('Invalid path');
          return;
        }

        const dest = join(modelsRoot, relPath);
        mkdirSync(dirname(dest), {recursive: true});

        const file = createWriteStream(dest);
        req.pipe(file);
        file.on('finish', () => {
          const manifest = readManifest();
          const key = repoId ? `${repoId}/${relPath.split('/').pop()}` : relPath;
          manifest[key] = {
            etag,
            size: Number(size) || undefined,
            url,
            savedAt: new Date().toISOString(),
            path: relPath,
          };
          writeManifest(manifest);
          res.statusCode = 200;
          res.end('OK');
        });
        file.on('error', (error) => {
          res.statusCode = 500;
          res.end(error.message);
        });
      });
    },
  };
}

export function repoToSlug(repoId) {
  return repoId.replace(/\//g, '__');
}

export function modelRelPath(repoId, filename) {
  return `${repoToSlug(repoId)}/${filename}`;
}

export function updateManifestEntry(repoId, filename, meta) {
  const manifest = readManifest();
  const key = `${repoId}/${filename}`;
  manifest[key] = {
    ...manifest[key],
    ...meta,
    path: modelRelPath(repoId, filename),
    savedAt: new Date().toISOString(),
  };
  writeManifest(manifest);
}
