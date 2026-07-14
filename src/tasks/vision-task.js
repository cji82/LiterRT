import {loadAndCompile} from '@litertjs/core';
import {runWithTfjsTensors} from '@litertjs/tfjs-interop';
import * as tf from '@tensorflow/tfjs';
import {assetUrl} from '../asset-url.js';
import {acquireModelBuffer} from '../model-store.js';
import {inspectVisionModel} from '../model-compat.js';
import {ensureRuntime, isRuntimeReady} from './litert-runtime.js';

let compiledModel = null;
let modelMeta = null;
let imagenetLabels = [];

export {isRuntimeReady, ensureRuntime};

export function isReady() {
  return compiledModel !== null;
}

export function getModelMeta() {
  return modelMeta;
}

export async function loadLabels() {
  try {
    const response = await fetch(assetUrl('imagenet-1k-id2label.json'));
    const id2label = await response.json();
    imagenetLabels = Object.values(id2label);
  } catch {
    imagenetLabels = [];
  }
}

export async function loadModel(entry, accelerator, _cache, onProgress) {
  if (compiledModel) {
    compiledModel.delete?.();
    compiledModel = null;
    modelMeta = null;
  }

  const buffer = await acquireModelBuffer(entry, (progress, detail, meta) => {
    onProgress?.(progress, detail, meta);
  });

  onProgress?.(0.95, `${accelerator}로 컴파일 중…`);
  compiledModel = await loadAndCompile(buffer, {accelerator});
  modelMeta = inspectVisionModel(compiledModel);
  onProgress?.(1, `${entry.name} 준비 완료`);
}

function preprocessImage(imageEl) {
  const shape = modelMeta.inputShape;
  const [, cOrH, hOrW, maybeW] = shape;
  const isNchw = shape.length === 4 && (cOrH === 1 || cOrH === 3);
  const height = isNchw ? hOrW : cOrH;
  const width = isNchw ? maybeW : hOrW;
  const channels = isNchw ? cOrH : maybeW;

  return tf.tidy(() => {
    let image = tf.browser.fromPixels(imageEl, channels === 1 ? 1 : 3).div(255);
    if (channels === 1 && image.shape[2] === 3) {
      image = image.mean(2).expandDims(2);
    }
    image = image.resizeBilinear([height, width]);
    if (channels === 3) {
      image = image.sub([0.485, 0.456, 0.406]).div([0.229, 0.224, 0.225]);
    }
    if (isNchw) {
      return image.reshape([1, height, width, channels]).transpose([0, 3, 1, 2]);
    }
    return image.reshape([1, height, width, channels]);
  });
}

export async function runVision(imageEl) {
  if (!compiledModel) throw new Error('모델이 로드되지 않았습니다.');

  const imageData = preprocessImage(imageEl);
  const start = performance.now();
  const outputs = await runWithTfjsTensors(compiledModel, [imageData]);
  const elapsedMs = (performance.now() - start).toFixed(0);
  tf.dispose(imageData);
  return {outputs, elapsedMs, labels: imagenetLabels};
}

export function dispose() {
  compiledModel?.delete?.();
  compiledModel = null;
  modelMeta = null;
}
