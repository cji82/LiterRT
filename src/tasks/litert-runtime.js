import {loadLiteRt, getWebGpuDevice, supportsFeature} from '@litertjs/core';
import * as tf from '@tensorflow/tfjs';
import {WebGPUBackend} from '@tensorflow/tfjs-backend-webgpu';
import {fetchWithProgress} from '../init-progress.js';
import {formatBytes} from '../format-bytes.js';
import {assetUrl} from '../asset-url.js';

const WASM_LOAD_TIMEOUT_MS = 120_000;

let litertReady = false;

export function isRuntimeReady() {
  return litertReady;
}

async function loadLiteRtRuntime(onProgress) {
  const relaxedSimd = await supportsFeature('relaxedSimd');
  const wasmFile = relaxedSimd ? 'litert_wasm_internal.wasm' : 'litert_wasm_compat_internal.wasm';

  onProgress(0.05, `WASM 바이너리 다운로드 (${wasmFile})…`);
  await fetchWithProgress(assetUrl(`wasm/${wasmFile}`), ({loaded, total}) => {
    const ratio = total > 0 ? loaded / total : Math.min(loaded / (9 * 1024 * 1024), 0.95);
    onProgress(0.05 + ratio * 0.55, `WASM: ${formatBytes(loaded)}${total ? ` / ${formatBytes(total)}` : ''}`);
  });

  onProgress(0.65, 'WASM 컴파일 중…');

  let ticks = 0;
  const heartbeat = setInterval(() => {
    ticks += 1;
    onProgress(Math.min(0.94, 0.65 + ticks * 0.03), `WASM 컴파일 중… (${ticks * 2}초)`);
  }, 2000);

  try {
    await Promise.race([
      loadLiteRt(assetUrl('wasm/')),
      new Promise((_, reject) => {
        setTimeout(() => reject(new Error('WASM 로드 시간 초과')), WASM_LOAD_TIMEOUT_MS);
      }),
    ]);
  } finally {
    clearInterval(heartbeat);
  }

  onProgress(1, 'LiteRT WASM 준비 완료');
}

export async function ensureRuntime(progress) {
  if (!navigator.gpu) {
    throw new Error('WebGPU가 필요합니다. Chrome/Edge 113+를 사용하세요.');
  }
  if (litertReady) return;

  progress?.('tfjs', 0, 'TensorFlow.js WebGPU 초기화…');
  await tf.setBackend('webgpu');

  progress?.('wasm', 0, 'LiteRT WASM 로드…');
  await loadLiteRtRuntime((p, detail) => progress?.('wasm', p, detail));

  const device = getWebGpuDevice();
  tf.removeBackend('webgpu');
  tf.registerBackend('webgpu', () => new WebGPUBackend(device, device.adapterInfo));
  await tf.setBackend('webgpu');

  litertReady = true;
}
