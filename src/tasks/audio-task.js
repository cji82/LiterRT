import {loadAndCompile} from '@litertjs/core';
import {runWithTfjsTensors} from '@litertjs/tfjs-interop';
import * as tf from '@tensorflow/tfjs';
import {acquireModelBuffer} from '../model-store.js';
import {inspectAudioModel} from '../model-compat.js';
import {ensureRuntime, isRuntimeReady} from './litert-runtime.js';

let compiledModel = null;
let modelMeta = null;

export {isRuntimeReady, ensureRuntime};

export function isReady() {
  return compiledModel !== null;
}

export function getModelMeta() {
  return modelMeta;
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
  modelMeta = inspectAudioModel(compiledModel);
  onProgress?.(1, `${entry.name} 준비 완료`);
}

async function decodeMonoWav(file, targetRate = 16000) {
  const ctx = new AudioContext({sampleRate: targetRate});
  try {
    const audioBuffer = await ctx.decodeAudioData(await file.arrayBuffer());
    const {numberOfChannels, length, sampleRate} = audioBuffer;
    const mono = new Float32Array(length);
    for (let ch = 0; ch < numberOfChannels; ch += 1) {
      const data = audioBuffer.getChannelData(ch);
      for (let i = 0; i < length; i += 1) mono[i] += data[i] / numberOfChannels;
    }

    if (sampleRate === targetRate) return mono;

    const outLen = Math.max(1, Math.round((length * targetRate) / sampleRate));
    const resampled = new Float32Array(outLen);
    const ratio = sampleRate / targetRate;
    for (let i = 0; i < outLen; i += 1) {
      const src = i * ratio;
      const i0 = Math.floor(src);
      const i1 = Math.min(i0 + 1, length - 1);
      const t = src - i0;
      resampled[i] = mono[i0] * (1 - t) + mono[i1] * t;
    }
    return resampled;
  } finally {
    await ctx.close().catch(() => {});
  }
}

function fitSamples(samples, need) {
  if (need <= 0) return samples;
  if (samples.length === need) return samples;
  if (samples.length > need) return samples.slice(0, need);
  const out = new Float32Array(need);
  out.set(samples);
  return out;
}

function buildInputTensors(waveform) {
  const tensors = [];
  for (let i = 0; i < modelMeta.inputs.length; i += 1) {
    const detail = modelMeta.inputs[i];
    const shape = detail.shape.map((dim) => (dim < 0 ? 1 : dim));
    if (i === modelMeta.primaryIndex && modelMeta.mode !== 'other') {
      const flat = product(shape);
      const samples = fitSamples(waveform, flat);
      tensors.push(tf.tensor(samples, shape, 'float32'));
    } else {
      tensors.push(tf.zeros(shape, 'float32'));
    }
  }
  return tensors;
}

function product(shape) {
  return shape.reduce((acc, dim) => acc * Math.max(dim || 1, 1), 1);
}

export async function runAudio(file) {
  if (!compiledModel || !modelMeta) throw new Error('모델이 로드되지 않았습니다.');
  if (!file) throw new Error('오디오 파일을 선택하세요.');

  if (modelMeta.mode === 'other' && modelMeta.inputs.length > 1) {
    throw new Error(
      `이 모델은 입력 ${modelMeta.inputs.length}개(예: 멜스펙/토큰)라 단순 파형 업로드로는 실행할 수 없습니다.`,
    );
  }

  const waveform = await decodeMonoWav(file, 16000);
  const inputs = buildInputTensors(waveform);
  const start = performance.now();
  let outputs;
  try {
    outputs = await runWithTfjsTensors(compiledModel, inputs);
  } finally {
    for (const tensor of inputs) tf.dispose(tensor);
  }
  const elapsedMs = (performance.now() - start).toFixed(0);
  return {outputs, elapsedMs, meta: modelMeta, sampleCount: waveform.length};
}

export function dispose() {
  compiledModel?.delete?.();
  compiledModel = null;
  modelMeta = null;
}
