/** HF 카테고리별 — 무엇을 하는 묶음인지 (한국어) */
export const CATEGORY_EXPLAIN = {
  'web-llm-models': {
    summary: '브라우저에서 채팅 가능한 웹용 LLM',
    detail:
      'LiteRT-LM 웹 런타임용 언어 모델입니다. 텍스트를 주고받으며 대화합니다. 현재 `-web`/`Web`.litertlm 아티팩트만 실행됩니다 (예: Gemma 4 E2B/E4B, Gemma 3n).',
    input: '채팅 메시지(텍스트)',
    output: '스트리밍 텍스트 응답',
  },
  'web-classical-models': {
    summary: '웹에서 돌리기 좋은 고전 ML 모델 모음',
    detail:
      '이미지 분류·분할·음성 인식 등 전통적인(비-LLM) LiteRT 모델입니다. 보통 `.tflite`를 받습니다.',
    input: '작업에 따라 이미지 또는 오디오',
    output: '클래스 점수, 마스크, 텐서 등',
  },
  'vision-models': {
    summary: '이미지·비전 전반',
    detail:
      '사진을 넣으면 분류, 물체 검출, 영역 분할, 관절/키포인트, 깊이 추정, 초해상도, 특징 추출 등을 수행합니다.',
    input: '이미지',
    output: '라벨/박스/마스크/맵/벡터 등 (모델마다 다름)',
  },
  'image-classification-models': {
    summary: '이미지 분류 전용',
    detail:
      '한 장의 사진을 ImageNet 등 클래스 중 무엇인지 맞춥니다. ResNet, MobileNet, EfficientNet, ViT 등이 속합니다.',
    input: '이미지',
    output: 'Top-K 클래스 이름과 확률',
  },
  audio: {
    summary: '소리·음성 관련 모델',
    detail:
      '음성을 글자로(ASR), 글자를 음성으로(TTS), 키워드 감지, 오디오 분류/변환 등을 다룹니다.',
    input: '오디오(또는 TTS는 텍스트/음소)',
    output: '텍스트·파형·클래스 점수 등',
  },
  asr: {
    summary: '음성 → 텍스트 (Speech Recognition)',
    detail:
      '말소리를 텍스트로 바꿉니다. Whisper, Parakeet 등이 포함됩니다. 브라우저에서는 전처리(멜스펙 등) 제한으로 전체 문장 디코딩이 안 될 수 있습니다.',
    input: '오디오 파형',
    output: '이상적으로는 전사 텍스트 (현재는 텐서 중심)',
  },
  genai: {
    summary: '온디바이스 생성형 AI',
    detail:
      'LLM 채팅, 멀티모달, 임베딩, 이미지 생성 등 생성형 모델을 묶은 컬렉션입니다. 웹에서 바로 되는 것은 주로 Web LLM 아티팩트입니다.',
    input: '텍스트 (일부는 이미지·오디오)',
    output: '생성된 텍스트/임베딩 등',
  },
  'multi-modality-models': {
    summary: '이미지+텍스트 등 멀티모달',
    detail:
      '한 번에 여러 종류의 입력을 받는 모델입니다. (예: Gemma 4 / Gemma 3n) 웹에서는 지원되는 채팅용 아티팩트 위주로 동작합니다.',
    input: '텍스트 (+ 가능하면 이미지/오디오)',
    output: '텍스트 응답',
  },
  'gemma-family': {
    summary: 'Google Gemma 계열',
    detail:
      'Gemma / Gemma 3 / Gemma 4 / FunctionGemma / EmbeddingGemma 등 Gemma 패밀리 모델 모음입니다.',
    input: '모델에 따라 텍스트 또는 임베딩용 문장',
    output: '채팅 응답 또는 임베딩 벡터',
  },
  'qwen-family': {
    summary: 'Qwen 계열 LLM',
    detail:
      '알리바바 Qwen 계열 온디바이스 모델입니다. 웹용 `-web.litertlm`이 없으면 브라우저에서 바로 실행되지 않을 수 있습니다.',
    input: '텍스트',
    output: '생성된 텍스트',
  },
  'community-contribution': {
    summary: '커뮤니티 기여 모델',
    detail: '기여자가 올린 LiteRT 변환 모델입니다. 작업 유형은 모델마다 다릅니다.',
    input: '모델별 상이',
    output: '모델별 상이',
  },
};

/** pipeline_tag(작업 유형)별 — 이 모델이 하는 일 */
export const TASK_EXPLAIN = {
  'image-classification': {
    summary: '이미지를 클래스로 분류',
    detail: '예: 강아지/고양이/자동차처럼 “이 사진이 무엇인가”를 맞춥니다.',
  },
  'image-segmentation': {
    summary: '픽셀 단위로 영역 나누기',
    detail: '배경/인물/도로 등 영역을 마스크로 분리합니다.',
  },
  'mask-generation': {
    summary: '마스크 생성',
    detail: 'SAM 계열처럼 관심 영역의 마스크를 만듭니다.',
  },
  'object-detection': {
    summary: '물체 검출',
    detail: '이미지에서 물체의 위치(박스)와 종류를 찾습니다.',
  },
  'keypoint-detection': {
    summary: '키포인트/포즈 검출',
    detail: '관절, 얼굴점, 손 랜드마크 등 좌표를 추정합니다.',
  },
  'depth-estimation': {
    summary: '깊이(거리) 추정',
    detail: '사진 각 픽셀이 카메라에서 얼마나 먼지 맵으로 만듭니다.',
  },
  'image-to-image': {
    summary: '이미지 변환',
    detail: '초해상도, 디헤이즈, 스타일 변환, 복원 등 이미지를 다른 이미지로 바꿉니다.',
  },
  'image-feature-extraction': {
    summary: '이미지 특징 벡터 추출',
    detail: '검색·유사도에 쓰는 임베딩을 뽑습니다. 레이블 분류가 아닐 수 있습니다.',
  },
  'text-generation': {
    summary: '텍스트 생성 / 채팅',
    detail: '프롬프트를 받아 이어서 글을 생성합니다. 대화형 LLM이 여기에 속합니다.',
  },
  'automatic-speech-recognition': {
    summary: '음성 인식 (말로 한 내용 → 글)',
    detail: '오디오를 텍스트로 변환합니다.',
  },
  'text-to-speech': {
    summary: '음성 합성 (글 → 소리)',
    detail: '텍스트를 읽어 주는 음성을 생성합니다.',
  },
  'audio-classification': {
    summary: '오디오 분류',
    detail: '소리의 종류, 키워드, 피치 등을 분류하거나 점수를 냅니다.',
  },
  'audio-to-audio': {
    summary: '오디오 변환',
    detail: '노이즈 제거, 소스 분리 등 소리→소리 변환입니다.',
  },
  'video-classification': {
    summary: '비디오 분류',
    detail: '영상 클립의 행동/장면을 분류합니다.',
  },
  'sentence-similarity': {
    summary: '문장 유사도 / 임베딩',
    detail: '문장을 벡터로 만들어 비슷한 문장을 찾습니다.',
  },
  'question-answering': {
    summary: '질의응답',
    detail: '지문과 질문을 받아 답을 찾습니다.',
  },
  'text-to-image': {
    summary: '텍스트→이미지 생성',
    detail: '설명 문장으로 이미지를 생성합니다.',
  },
  unknown: {
    summary: '작업 유형 미표기',
    detail: 'HF에 pipeline_tag가 없어 자동 분류되지 않았습니다. 모델 카드/파일명을 참고하세요.',
  },
};

export function explainCategory(categoryId) {
  return (
    CATEGORY_EXPLAIN[categoryId] ?? {
      summary: 'LiteRT 커뮤니티 모델 묶음',
      detail: 'Hugging Face litert-community 컬렉션입니다.',
      input: '모델별 상이',
      output: '모델별 상이',
    }
  );
}

export function explainTask(taskId) {
  return (
    TASK_EXPLAIN[taskId] ?? {
      summary: taskId ? String(taskId).replace(/-/g, ' ') : '알 수 없는 작업',
      detail: '실험적 LiteRT 모델입니다. 입력·출력은 모델 구조에 따릅니다.',
    }
  );
}

/** 모델 한 줄 설명: 작업 유형 + 이름 힌트 */
export function explainModel(entry) {
  const task = explainTask(entry?.task || 'unknown');
  const name = (entry?.name || entry?.id || '').toLowerCase();
  const hints = [];

  if (/whisper|parakeet|moonshine|asr/.test(name)) hints.push('음성→텍스트(ASR)에 가깝습니다.');
  if (/kokoro|matcha|tts|g2p/.test(name)) hints.push('텍스트→음성(TTS/G2P) 계열일 수 있습니다.');
  if (/yolo|detr|fasterrcnn|yunet/.test(name)) hints.push('물체/얼굴 검출용일 가능성이 큽니다.');
  if (/unet|deeplab|segmentation|modnet|sam/.test(name)) hints.push('분할·마스크용일 가능성이 큽니다.');
  if (/resnet|mobilenet|efficientnet|vit|convnext|densenet/.test(name)) {
    hints.push('대표적으로 이미지 분류에 쓰입니다.');
  }
  if (/gemma|qwen|llama|instruct/.test(name) && entry?.task === 'text-generation') {
    hints.push('대화/지시 따르기용 LLM입니다.');
  }
  if (/depth|midas/.test(name)) hints.push('깊이 추정용일 수 있습니다.');
  if (/esrgan|edsr|dehaze|gfpgan/.test(name)) hints.push('화질 개선·복원(이미지→이미지)용일 수 있습니다.');

  return {
    summary: task.summary,
    detail: [task.detail, ...hints].filter(Boolean).join(' '),
  };
}
