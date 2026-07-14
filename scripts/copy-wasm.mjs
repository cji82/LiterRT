import {cpSync, existsSync, mkdirSync, readdirSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'node_modules', '@litertjs', 'core', 'wasm');
const dest = join(root, 'public', 'wasm');

if (!existsSync(src)) {
  console.log('LiteRT wasm files not found yet. Run npm install first.');
  process.exit(0);
}

mkdirSync(dest, {recursive: true});
cpSync(src, dest, {recursive: true});

const wasmCount = readdirSync(dest).filter((name) => name.endsWith('.wasm')).length;
if (wasmCount === 0) {
  console.error('ERROR: .wasm files missing in public/wasm/. Reinstall @litertjs/core.');
  process.exit(1);
}

console.log(`Copied LiteRT wasm files to public/wasm/ (${wasmCount} .wasm binaries)`);
