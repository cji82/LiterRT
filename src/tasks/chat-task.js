import {Engine} from '@litert-lm/core';
import {isLitertLmWebCompatible} from '../hf-catalog.js';
import {acquireModelBlob} from '../model-store.js';

let engine = null;
let conversation = null;
let loadedModelId = null;

export function isReady() {
  return engine !== null && conversation !== null;
}

export async function ensureRuntime() {
  if (!navigator.gpu) {
    throw new Error('LiteRT-LM은 WebGPU가 필요합니다. Chrome/Edge 113+를 사용하세요.');
  }
}

export async function loadModel(entry, _modelCache, onProgress) {
  dispose();

  if (!isLitertLmWebCompatible(entry)) {
    throw new Error(
      '브라우저 LiteRT-LM은 현재 Gemma 4 E2B/E4B의 `-web.litertlm`만 지원합니다. (모바일 PrefillDecode 모델은 미지원)',
    );
  }

  const modelSource = await acquireModelBlob(entry, (progress, detail, meta) => {
    onProgress?.(progress, detail, meta);
  });

  onProgress?.(0.85, 'LiteRT-LM 엔진 초기화 중… (WebGPU)');
  try {
    engine = await Engine.create({
      model: modelSource,
      mainExecutorSettings: {maxNumTokens: 8192},
    });
  } catch (error) {
    const message = String(error?.message ?? error);
    if (/PrefillDecode|Streaming kTfLite/i.test(message)) {
      throw new Error(
        `${entry.name}은 웹용 모델이 아닙니다. Gemma 4 E2B/E4B (-web.litertlm)을 선택하세요.`,
      );
    }
    throw error;
  }

  onProgress?.(0.95, '대화 세션 생성 중…');
  conversation = await engine.createConversation({
    preface: {
      messages: [{role: 'system', content: 'You are a helpful assistant. Reply concisely.'}],
    },
  });

  loadedModelId = entry.id;
  onProgress?.(1, `${entry.name} 채팅 준비 완료`);
}

export async function sendMessageStreaming(text, onChunk) {
  if (!conversation) throw new Error('채팅 모델이 로드되지 않았습니다.');

  const stream = conversation.sendMessageStreaming(text);
  let fullText = '';

  for await (const chunk of stream) {
    for (const item of chunk.content) {
      if (item.type === 'text' && item.text) {
        fullText += item.text;
        onChunk(item.text, fullText);
      }
    }
  }

  return fullText;
}

export function dispose() {
  conversation = null;
  engine?.delete?.();
  engine = null;
  loadedModelId = null;
}

export function getLoadedModelId() {
  return loadedModelId;
}
