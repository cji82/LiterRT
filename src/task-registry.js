/** 카테고리(HF 컬렉션) → 패널/런타임 힌트 */
export const CATEGORY_DEFINITIONS = {
  'web-llm-models': {
    id: 'web-llm-models',
    label: 'Web LLM Models',
    runtime: 'litert-lm',
    panel: 'chat',
    description: 'LiteRT models that can run on the Web',
    defaultModelId: 'litert-community/gemma-4-E2B-it-litert-lm',
    searchPlaceholder: 'gemma-4, gemma-3n...',
  },
  'web-classical-models': {
    id: 'web-classical-models',
    label: 'Web Classical Models',
    runtime: 'litert',
    panel: 'vision',
    outputMode: 'auto',
    description: 'Classical Models for the Web',
    defaultModelId: 'litert-community/resnet18',
    searchPlaceholder: 'resnet, mobilenet...',
  },
  'vision-models': {
    id: 'vision-models',
    label: 'Vision models',
    runtime: 'litert',
    panel: 'vision',
    outputMode: 'auto',
    description:
      'Vision models for LiteRT: image classification, detection, segmentation, keypoints, depth, OCR, enhancement, and zero-shot vision encoders.',
    defaultModelId: 'litert-community/MobileNet-v2',
    searchPlaceholder: 'mobilenet, yolo, sam...',
  },
  'image-classification-models': {
    id: 'image-classification-models',
    label: 'Image Classification Models',
    runtime: 'litert',
    panel: 'vision',
    outputMode: 'classification',
    description: 'LiteRT image-classification models from litert-community.',
    defaultModelId: 'litert-community/resnet18',
    searchPlaceholder: 'resnet, efficientnet, vit...',
  },
  audio: {
    id: 'audio',
    label: 'Audio',
    runtime: 'litert',
    panel: 'audio',
    outputMode: 'audio',
    description:
      'Audio models for LiteRT: speech recognition (ASR), text-to-speech, keyword spotting, and audio codecs.',
    defaultModelId: 'litert-community/whisper-tiny',
    searchPlaceholder: 'whisper, kokoro, asr...',
  },
  asr: {
    id: 'asr',
    label: 'ASR',
    runtime: 'litert',
    panel: 'audio',
    outputMode: 'audio',
    description: 'Automatic Speech Recognition Models',
    defaultModelId: 'litert-community/whisper-tiny',
    searchPlaceholder: 'whisper, parakeet...',
  },
  genai: {
    id: 'genai',
    label: 'GenAI',
    runtime: 'litert-lm',
    panel: 'chat',
    description:
      'Generative AI on device: LLMs, VLMs, audio-LMs (speech LMs), embeddings, and text-to-image — LiteRT / LiteRT-LM ready.',
    defaultModelId: 'litert-community/gemma-4-E2B-it-litert-lm',
    searchPlaceholder: 'gemma, qwen...',
  },
  'multi-modality-models': {
    id: 'multi-modality-models',
    label: 'Multi-Modality Models',
    runtime: 'litert-lm',
    panel: 'chat',
    description: 'LiteRT models that support multi-modality',
    defaultModelId: 'litert-community/gemma-4-E2B-it-litert-lm',
    searchPlaceholder: 'gemma-4, gemma-3n...',
  },
  'gemma-family': {
    id: 'gemma-family',
    label: 'Gemma Family',
    runtime: 'litert-lm',
    panel: 'chat',
    description: 'LiteRT models in the Gemma Family',
    defaultModelId: 'litert-community/gemma-4-E2B-it-litert-lm',
    searchPlaceholder: 'gemma...',
  },
  'qwen-family': {
    id: 'qwen-family',
    label: 'Qwen Family',
    runtime: 'none',
    panel: 'placeholder',
    status: 'unsupported',
    description: 'LiteRT models in the Qwen Family (웹용 -web.litertlm 필요)',
    defaultModelId: null,
    searchPlaceholder: 'qwen...',
  },
  'community-contribution': {
    id: 'community-contribution',
    label: 'Community Contribution',
    runtime: 'litert',
    panel: 'vision',
    outputMode: 'auto',
    description: 'Models submitted by community contributors.',
    defaultModelId: 'litert-community/MobileNet-v2',
    searchPlaceholder: '검색...',
  },
};

/** pipeline_tag → 추론 패널 (모델 실행 시) */
export const TASK_DEFINITIONS = {
  'image-classification': {
    id: 'image-classification',
    label: 'Image Classification',
    runtime: 'litert',
    panel: 'vision',
    outputMode: 'classification',
    description: '이미지를 클래스로 분류합니다 (ImageNet 등).',
    defaultModelId: 'litert-community/resnet18',
    searchPlaceholder: 'resnet, mobilenet...',
  },
  'image-segmentation': {
    id: 'image-segmentation',
    label: 'Image Segmentation',
    runtime: 'litert',
    panel: 'vision',
    outputMode: 'segmentation',
    description: '픽셀 단위로 영역을 분할합니다.',
    defaultModelId: null,
    searchPlaceholder: 'segmentation...',
  },
  'mask-generation': {
    id: 'mask-generation',
    label: 'Mask Generation',
    runtime: 'litert',
    panel: 'vision',
    outputMode: 'mask-generation',
    description: '이미지에서 마스크를 생성합니다.',
    defaultModelId: null,
    searchPlaceholder: 'sam...',
  },
  'object-detection': {
    id: 'object-detection',
    label: 'Object Detection',
    runtime: 'litert',
    panel: 'vision',
    outputMode: 'detection',
    description: '이미지에서 객체를 검출합니다.',
    defaultModelId: null,
    searchPlaceholder: 'yolo...',
  },
  'keypoint-detection': {
    id: 'keypoint-detection',
    label: 'Keypoint Detection',
    runtime: 'litert',
    panel: 'vision',
    outputMode: 'detection',
    description: '키포인트(관절 등)를 검출합니다.',
    defaultModelId: null,
    searchPlaceholder: 'pose...',
  },
  'depth-estimation': {
    id: 'depth-estimation',
    label: 'Depth Estimation',
    runtime: 'litert',
    panel: 'vision',
    outputMode: 'depth-estimation',
    description: '이미지 깊이(거리) 맵을 추정합니다.',
    defaultModelId: null,
    searchPlaceholder: 'depth...',
  },
  'image-to-image': {
    id: 'image-to-image',
    label: 'Image to Image',
    runtime: 'litert',
    panel: 'vision',
    outputMode: 'image-to-image',
    description: '입력 이미지를 변환합니다.',
    defaultModelId: null,
    searchPlaceholder: 'edsr...',
  },
  'image-feature-extraction': {
    id: 'image-feature-extraction',
    label: 'Feature Extraction',
    runtime: 'litert',
    panel: 'vision',
    outputMode: 'feature-extraction',
    description: '이미지 임베딩/특징 벡터를 추출합니다.',
    defaultModelId: null,
    searchPlaceholder: 'dino...',
  },
  'text-generation': {
    id: 'text-generation',
    label: 'Text Generation (Chat)',
    runtime: 'litert-lm',
    panel: 'chat',
    outputMode: 'chat',
    description: 'LiteRT-LM 웹 채팅 (`-web`/`Web`.litertlm).',
    defaultModelId: 'litert-community/gemma-4-E2B-it-litert-lm',
    searchPlaceholder: 'gemma-4...',
  },
  'automatic-speech-recognition': {
    id: 'automatic-speech-recognition',
    label: 'Speech Recognition',
    runtime: 'litert',
    panel: 'audio',
    outputMode: 'audio',
    description: '음성 인식 (파형 입력 · 출력은 텐서/실험적).',
    defaultModelId: 'litert-community/whisper-tiny',
    searchPlaceholder: 'whisper...',
  },
  'text-to-speech': {
    id: 'text-to-speech',
    label: 'Text to Speech',
    runtime: 'litert',
    panel: 'audio',
    outputMode: 'audio',
    description: '음성 합성 (일부 모델은 텍스트/G2P 입력이라 파형 UI와 맞지 않을 수 있음).',
    defaultModelId: null,
    searchPlaceholder: 'kokoro...',
  },
  'audio-classification': {
    id: 'audio-classification',
    label: 'Audio Classification',
    runtime: 'litert',
    panel: 'audio',
    outputMode: 'audio',
    description: '오디오 분류 / 피치 등.',
    defaultModelId: 'litert-community/Basic-Pitch-LiteRT',
    searchPlaceholder: 'audio...',
  },
  'audio-to-audio': {
    id: 'audio-to-audio',
    label: 'Audio to Audio',
    runtime: 'litert',
    panel: 'audio',
    outputMode: 'audio',
    description: '오디오 변환 (파형→파형/특징).',
    defaultModelId: null,
    searchPlaceholder: 'audio...',
  },
  'video-classification': {
    id: 'video-classification',
    label: 'Video Classification',
    runtime: 'none',
    panel: 'placeholder',
    status: 'unsupported',
    description: '비디오 분류 (비디오 UI 준비 중).',
    defaultModelId: null,
    searchPlaceholder: 'movinet...',
  },
  'sentence-similarity': {
    id: 'sentence-similarity',
    label: 'Sentence Similarity',
    runtime: 'none',
    panel: 'placeholder',
    status: 'unsupported',
    description: '문장 임베딩 (텍스트 UI 준비 중).',
    defaultModelId: null,
    searchPlaceholder: 'embedding...',
  },
  'question-answering': {
    id: 'question-answering',
    label: 'Question Answering',
    runtime: 'none',
    panel: 'placeholder',
    status: 'unsupported',
    description: '질의응답 (텍스트 UI 준비 중).',
    defaultModelId: null,
    searchPlaceholder: 'qa...',
  },
};

export function humanizeTaskId(taskId) {
  return String(taskId || 'unknown')
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function getCategory(categoryId, catalogMeta = null) {
  const fromMeta = catalogMeta?.categories?.find((item) => item.id === categoryId);
  const base = CATEGORY_DEFINITIONS[categoryId] ?? {
    id: categoryId,
    label: fromMeta?.title ?? humanizeTaskId(categoryId),
    runtime: 'litert',
    panel: 'vision',
    outputMode: 'auto',
    description: fromMeta?.description ?? '',
    defaultModelId: null,
    searchPlaceholder: '검색...',
    status: 'experimental',
  };

  return {
    ...base,
    label: fromMeta?.title ?? base.label,
    description: fromMeta?.description || base.description,
    url: fromMeta?.url ?? `https://huggingface.co/collections/litert-community/${categoryId}`,
  };
}

export function getTask(taskId) {
  if (TASK_DEFINITIONS[taskId]) return TASK_DEFINITIONS[taskId];
  return {
    id: taskId,
    label: humanizeTaskId(taskId || 'unknown'),
    runtime: 'litert',
    panel: 'vision',
    outputMode: 'auto',
    description: '실험적 LiteRT 추론 (출력 텐서 통계 표시).',
    defaultModelId: null,
    searchPlaceholder: '검색...',
    status: 'experimental',
  };
}

/** 카테고리 선택 시 패널 — LLM 계열은 chat, 오디오는 placeholder, 그 외 vision */
export function getCategoryPanel(categoryId, catalogMeta) {
  return getCategory(categoryId, catalogMeta);
}

export function taskLabel(taskId) {
  return getTask(taskId).label;
}

export function isSupportedTask(taskId) {
  const task = getTask(taskId);
  return task.status !== 'unsupported' && task.runtime !== 'none';
}

export function buildCategoryOptions(catalog, catalogMeta = null) {
  const counts = new Map();
  for (const entry of catalog) {
    const cats = entry.categories?.length ? entry.categories : entry.category ? [entry.category] : [];
    for (const categoryId of cats) {
      counts.set(categoryId, (counts.get(categoryId) ?? 0) + 1);
    }
  }

  const metaOrder = new Map((catalogMeta?.categories ?? []).map((item, index) => [item.id, index]));

  return [...counts.entries()]
    .sort((a, b) => {
      const ao = metaOrder.has(a[0]) ? metaOrder.get(a[0]) : 999;
      const bo = metaOrder.has(b[0]) ? metaOrder.get(b[0]) : 999;
      if (ao !== bo) return ao - bo;
      return b[1] - a[1];
    })
    .map(([categoryId, count]) => ({
      categoryId,
      count,
      category: getCategory(categoryId, catalogMeta),
    }));
}

/** @deprecated use buildCategoryOptions */
export function buildTaskOptions(catalog) {
  return buildCategoryOptions(catalog).map((item) => ({
    taskId: item.categoryId,
    count: item.count,
    task: item.category,
  }));
}

/** @deprecated use getTask */
export const TASKS = TASK_DEFINITIONS;
