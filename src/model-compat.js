const BLOCKLIST = [/rwkv/i, /hsemotion/i];

export function isKnownUnsupportedModel(repoId) {
  const name = repoId.replace(/^litert-community\//, '');
  return BLOCKLIST.some((pattern) => pattern.test(name));
}

function shapeArray(detail) {
  return Array.from(detail.shape ?? []);
}

export function validateSingleImageClassifier(compiledModel) {
  return inspectVisionModel(compiledModel);
}

export function inspectVisionModel(compiledModel) {
  const inputs = compiledModel.getInputDetails?.() ?? [];
  const outputs = compiledModel.getOutputDetails?.() ?? [];

  if (inputs.length !== 1) {
    const names = inputs.map((item) => item.name || `input_${item.index}`).join(', ');
    throw new Error(
      `입력 ${inputs.length}개 모델은 이 UI에서 지원하지 않습니다 (${names}). 다중 입력 모델은 별도 파이프라인이 필요합니다.`,
    );
  }

  if (outputs.length < 1) throw new Error('출력 텐서가 없습니다.');

  const shape = shapeArray(inputs[0]);
  if (shape.length !== 4) {
    throw new Error(`4차원 이미지 입력이 필요합니다: [${shape.join(', ')}]`);
  }

  const isNchw = shape[1] === 3 || shape[1] === 1;
  const isNhwc = shape[3] === 3 || shape[3] === 1;
  if (!isNchw && !isNhwc) {
    throw new Error(`이미지 텐서(채널 1 또는 3)가 필요합니다: [${shape.join(', ')}]`);
  }

  return {
    inputShape: isNchw ? shape : [shape[0], shape[3], shape[1], shape[2]],
    outputShapes: outputs.map((output) => shapeArray(output)),
    layout: isNchw ? 'nchw' : 'nhwc',
  };
}

function product(shape) {
  return shape.reduce((acc, dim) => acc * Math.max(Math.abs(dim) || 1, 1), 1);
}

function audioSampleHint(shape) {
  if (!shape?.length) return 0;
  // Prefer trailing large dimension as sample count.
  const last = Math.abs(shape[shape.length - 1]) || 0;
  if (last >= 256) return last;
  const flat = product(shape.map((dim) => (dim < 0 ? 1 : dim)));
  return flat >= 256 ? flat : 0;
}

/** LiteRT 오디오 모델 입력 검사 — 파형/[batch,samples] 우선 */
export function inspectAudioModel(compiledModel) {
  const inputs = compiledModel.getInputDetails?.() ?? [];
  const outputs = compiledModel.getOutputDetails?.() ?? [];
  if (!inputs.length) throw new Error('입력 텐서가 없습니다.');
  if (!outputs.length) throw new Error('출력 텐서가 없습니다.');

  const details = inputs.map((input, index) => ({
    index,
    name: input.name || `input_${index}`,
    shape: shapeArray(input),
    dtype: input.dtype ?? 'float32',
  }));

  let primaryIndex = 0;
  let bestScore = -1;
  for (const detail of details) {
    const samples = audioSampleHint(detail.shape);
    const score = samples + (detail.shape.length <= 3 ? 1000 : 0);
    if (score > bestScore) {
      bestScore = score;
      primaryIndex = detail.index;
    }
  }

  const primary = details[primaryIndex];
  const sampleCount = audioSampleHint(primary.shape);
  const mode =
    sampleCount >= 1000 && primary.shape.length <= 3
      ? 'waveform'
      : sampleCount > 0
        ? 'features'
        : 'other';

  return {
    inputs: details,
    outputs: outputs.map((output, index) => ({
      index,
      name: output.name || `output_${index}`,
      shape: shapeArray(output),
    })),
    primaryIndex,
    sampleCount,
    mode,
  };
}
