import * as tf from '@tensorflow/tfjs';

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
function tensorStats(tensor) {
  const data = tensor.dataSync();
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  for (let i = 0; i < data.length; i++) {
    min = Math.min(min, data[i]);
    max = Math.max(max, data[i]);
    sum += data[i];
  }
  return {
    shape: tensor.shape,
    length: data.length,
    min,
    max,
    mean: data.length ? sum / data.length : 0,
    sample: Array.from(data.slice(0, 8)),
  };
}

function normalizeToCanvas(tensor, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const imageData = ctx.createImageData(width, height);
  const flat = tensor.flatten().dataSync();
  let min = Infinity;
  let max = -Infinity;
  for (const v of flat) {
    min = Math.min(min, v);
    max = Math.max(max, v);
  }
  const span = Math.max(1e-6, max - min);
  for (let i = 0; i < width * height; i++) {
    const v = Math.round(((flat[i] - min) / span) * 255);
    const o = i * 4;
    imageData.data[o] = v;
    imageData.data[o + 1] = v;
    imageData.data[o + 2] = v;
    imageData.data[o + 3] = 255;
  }
  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

function maskOverlayCanvas(maskTensor, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const flat = maskTensor.flatten().dataSync();
  const imageData = ctx.createImageData(width, height);
  for (let i = 0; i < width * height; i++) {
    const v = flat[i] > 0.5 ? 120 : 0;
    const o = i * 4;
    imageData.data[o] = 79;
    imageData.data[o + 1] = 140;
    imageData.data[o + 2] = 255;
    imageData.data[o + 3] = v;
  }
  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

export async function renderVisionOutput({mode, outputs, labels, previewEl, overlayEl, resultsEl}) {
  overlayEl.innerHTML = '';
  resultsEl.innerHTML = '';

  const primary = outputs[0];
  if (!primary) {
    resultsEl.innerHTML = '<p>출력 텐서가 없습니다.</p>';
    return;
  }

  const stats = tensorStats(primary);
  const previewW = previewEl?.naturalWidth || previewEl?.width || 360;
  const previewH = previewEl?.naturalHeight || previewEl?.height || 360;

  if (mode === 'classification' || (mode === 'auto' && primary.rank >= 1 && primary.shape.at(-1) >= 10)) {
    const classes = primary.shape.at(-1) ?? primary.size;
    const topK = Math.min(5, classes);
    const top = tf.topk(primary.reshape([-1]), topK);
    const values = await top.values.data();
    const indices = await top.indices.data();
    tf.dispose(top);

    const ol = document.createElement('ol');
    ol.className = 'pred-list';
    const scores = Array.from(values);
    const looksLikeProb = scores.every((v) => v >= 0 && v <= 1.0001);
    const maxScore = Math.max(...scores, 1e-9);

    for (let i = 0; i < topK; i++) {
      const score = scores[i];
      const displayPct = looksLikeProb ? score * 100 : (score / maxScore) * 100;
      const barPct = Math.max(0, Math.min(100, displayPct));
      const label = labels?.[indices[i]] ?? `class_${indices[i]}`;
      const li = document.createElement('li');
      li.className = 'pred-item';
      li.innerHTML = [
        `<div class="pred-meta"><span class="pred-label">${escapeHtml(label)}</span>`,
        `<strong class="pred-score">${looksLikeProb ? `${barPct.toFixed(1)}%` : score.toFixed(3)}</strong></div>`,
        `<div class="pred-track" aria-hidden="true"><span class="pred-bar" style="width:${barPct.toFixed(1)}%"></span></div>`,
      ].join('');
      ol.appendChild(li);
    }
    resultsEl.appendChild(ol);
    return;
  }

  if (
    mode === 'segmentation' ||
    mode === 'mask-generation' ||
    (mode === 'auto' && primary.rank >= 2 && primary.shape.length <= 4)
  ) {
    const [, h = 224, w = h] = primary.shape.length === 4 ? primary.shape.slice(1) : primary.shape;
    const mask = primary.reshape([h, w]);
    const overlay = maskOverlayCanvas(mask, w, h);
    overlay.className = 'output-overlay';
    overlay.style.width = `${Math.min(previewW, 360)}px`;
    overlayEl.appendChild(overlay);
    resultsEl.innerHTML = `<p>세그멘테이션 마스크 (${w}×${h}) · 추론 완료</p>`;
    tf.dispose(mask);
    return;
  }

  if (mode === 'depth-estimation' || mode === 'image-to-image') {
    const shape = primary.shape;
    const h = shape.at(-2) ?? 224;
    const w = shape.at(-1) ?? 224;
    const plane = primary.rank > 2 ? primary.reshape([h, w]) : primary.reshape([h, w]);
    const canvas = normalizeToCanvas(plane, w, h);
    canvas.className = 'output-canvas';
    canvas.style.width = `${Math.min(previewW, 360)}px`;
    overlayEl.appendChild(canvas);
    resultsEl.innerHTML = `<p>${mode === 'depth-estimation' ? '깊이 맵' : '출력 이미지'} (${w}×${h})</p>`;
    tf.dispose(plane);
    return;
  }

  if (mode === 'feature-extraction') {
    const pre = document.createElement('pre');
    pre.textContent = JSON.stringify(stats, null, 2);
    resultsEl.appendChild(pre);
    return;
  }

  const pre = document.createElement('pre');
  pre.textContent = [
    `출력 ${outputs.length}개`,
    `주 텐서 shape: [${stats.shape.join(', ')}]`,
    `min: ${stats.min.toFixed(4)}, max: ${stats.max.toFixed(4)}, mean: ${stats.mean.toFixed(4)}`,
    `sample: [${stats.sample.map((v) => v.toFixed(4)).join(', ')}]`,
  ].join('\n');
  resultsEl.appendChild(pre);
}
