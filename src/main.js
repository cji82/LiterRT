import {createInitProgress} from './init-progress.js';
import {assetUrl} from './asset-url.js';
import {fetchCatalog, filterModels, formatSizeTag, gatedLabel, isCatalogRunnable, isGatedModel, modelHubUrl} from './hf-catalog.js';
import {formatBytes} from './format-bytes.js';
import {buildCategoryOptions, getCategory, getTask, taskLabel} from './task-registry.js';
import {explainCategory, explainModel} from './explanations.js';
import {renderVisionOutput} from './output-renderer.js';
import * as visionTask from './tasks/vision-task.js';
import * as chatTask from './tasks/chat-task.js';
import * as audioTask from './tasks/audio-task.js';

const DEFAULT_IMAGE = assetUrl('sample.jpg');

const appEl = document.querySelector('.app');
const initProgress = createInitProgress(appEl);
const statusEl = document.getElementById('status');
const taskFilterEl = document.getElementById('task-filter');
const modelSearchEl = document.getElementById('model-search');
const modelSelectEl = document.getElementById('model-select');
const loadModelBtn = document.getElementById('load-model-btn');
const modelInfoEl = document.getElementById('model-info');
const modelHubLinkEl = document.getElementById('model-hub-link');
const categoryDescEl = document.getElementById('category-desc');

const panelVision = document.getElementById('panel-vision');
const panelChat = document.getElementById('panel-chat');
const panelAudio = document.getElementById('panel-audio');
const panelPlaceholder = document.getElementById('panel-placeholder');
const visionPanelTitle = document.getElementById('vision-panel-title');
const visionPanelHint = document.getElementById('vision-panel-hint');
const audioPanelTitle = document.getElementById('audio-panel-title');
const audioPanelHint = document.getElementById('audio-panel-hint');
const placeholderTitle = document.getElementById('placeholder-title');
const placeholderBody = document.getElementById('placeholder-body');
const previewEl = document.getElementById('preview');
const outputOverlayEl = document.getElementById('output-overlay');
const resultsOutputEl = document.getElementById('results-output');
const resultsTitleEl = document.getElementById('results-title');
const fileInput = document.getElementById('file-input');
const runBtn = document.getElementById('run-btn');
const acceleratorSelect = document.getElementById('accelerator');
const audioFileInput = document.getElementById('audio-file-input');
const audioRunBtn = document.getElementById('audio-run-btn');
const audioAcceleratorSelect = document.getElementById('audio-accelerator');
const audioPreviewEl = document.getElementById('audio-preview');
const audioMetaEl = document.getElementById('audio-meta');
const audioResultsEl = document.getElementById('audio-results-output');
const chatLogEl = document.getElementById('chat-log');
const chatFormEl = document.getElementById('chat-form');
const chatInputEl = document.getElementById('chat-input');
const chatSendBtn = document.getElementById('chat-send-btn');

let catalog = [];
let catalogMeta = {categories: []};
let categoryOptions = [];
let activeCategoryId = 'vision-models';
let modelLoaded = false;
let selectedAudioFile = null;

function setStatus(message, type = '') {
  statusEl.textContent = message;
  statusEl.className = `status${type ? ` ${type}` : ''}`;
}

function getActiveCategory() {
  return getCategory(activeCategoryId, catalogMeta);
}

/** 실행 런타임은 모델 pipeline_tag, UI 패널은 카테고리 */
function getEntryTask(entry) {
  return getTask(entry?.task);
}

function getSelectedEntry() {
  return catalog.find((entry) => entry.id === modelSelectEl.value) ?? null;
}

function showCategoryPanel(categoryId) {
  const category = getCategory(categoryId, catalogMeta);
  panelVision.hidden = category.panel !== 'vision';
  panelChat.hidden = category.panel !== 'chat';
  panelAudio.hidden = category.panel !== 'audio';
  panelPlaceholder.hidden = category.panel !== 'placeholder';

  if (category.panel === 'vision') {
    visionPanelTitle.textContent = `2. ${category.label} 테스트`;
    const explain = explainCategory(categoryId);
    visionPanelHint.textContent = `${explain.summary}. ${explain.detail}`;
    resultsTitleEl.textContent = '결과';
  } else if (category.panel === 'audio') {
    audioPanelTitle.textContent = `2. ${category.label} 테스트`;
    const explain = explainCategory(categoryId);
    audioPanelHint.textContent = `${explain.summary}. ${explain.detail} · 파형 입력이 맞는 모델만 실행 가능 (ASR 텍스트 디코딩은 제한적).`;
  } else if (category.panel === 'placeholder') {
    placeholderTitle.textContent = `2. ${category.label}`;
    const explain = explainCategory(categoryId);
    placeholderBody.innerHTML = [
      `<strong>${explain.summary}</strong><br>${explain.detail}`,
      category.url
        ? `<br><a href="${category.url}" target="_blank" rel="noreferrer">HF 컬렉션 보기</a>`
        : '',
    ].join('');
  }
}

function renderCategoryDesc(categoryId) {
  const category = getCategory(categoryId, catalogMeta);
  const explain = explainCategory(categoryId);
  const count = categoryOptions.find((item) => item.categoryId === categoryId)?.count;
  categoryDescEl.innerHTML = [
    `<strong>${category.label} — ${explain.summary}</strong>`,
    `<div>${explain.detail}</div>`,
    `<div class="io">입력: ${explain.input} · 출력: ${explain.output}` +
      (count != null ? ` · 모델 ${count}개` : '') +
      '</div>',
    category.url
      ? `<div class="io"><a href="${category.url}" target="_blank" rel="noreferrer">HF 컬렉션 설명 보기</a></div>`
      : '',
  ].join('');
}

function updateModelInfo(entry) {
  if (!entry) {
    modelInfoEl.textContent = '모델을 선택하세요.';
    return;
  }

  const category = getActiveCategory();
  const entryTask = getEntryTask(entry);
  const modelExplain = explainModel(entry);
  const runnable = isCatalogRunnable(entry);
  modelHubLinkEl.href = modelHubUrl(entry.id);

  const option = categoryOptions.find((item) => item.categoryId === activeCategoryId);
  modelInfoEl.innerHTML = [
    `<span class="badge">${category.label}</span>`,
    `<span class="badge">${taskLabel(entry.task)}</span>`,
    runnable ? '<span class="badge">실행 가능</span>' : '<span class="badge warn">미지원</span>',
    isGatedModel(entry)
      ? `<span class="badge warn" title=".env에 HF_TOKEN 필요">${gatedLabel(entry)}</span>`
      : `<span class="badge ok">${gatedLabel(entry)}</span>`,
    option ? `<span class="badge">${option.count}개 모델</span>` : '',
    entry.size ? `<span class="badge">용량 ${formatBytes(entry.size)}</span>` : '',
    `<div class="explain"><strong>이 모델은?</strong> ${modelExplain.summary}<br>${modelExplain.detail}</div>`,
    `<div>${entry.id}` +
      (entry.downloads ? ` · HF ${entry.downloads.toLocaleString()}` : '') +
      '</div>',
    isGatedModel(entry)
      ? `<div><strong>로그인:</strong> <a href="${modelHubUrl(entry.id)}" target="_blank" rel="noreferrer">모델 페이지</a>에서 Access 동의 후 .env에 HF_TOKEN 설정</div>`
      : '',
    entryTask.runtime === 'litert-lm'
      ? '<div><strong>주의:</strong> 웹에서는 `-web`/`Web`.litertlm 아티팩트만 실행됩니다.</div>'
      : '',
  ].join('');
}

function refreshModelSelect() {
  const category = getActiveCategory();
  modelSearchEl.placeholder = category?.searchPlaceholder ?? '검색...';

  const filtered = filterModels(catalog, {
    category: activeCategoryId,
    query: modelSearchEl.value,
  });

  modelSelectEl.innerHTML = '';
  if (filtered.length === 0) {
    modelSelectEl.innerHTML = '<option value="">검색 결과 없음</option>';
    modelSelectEl.disabled = true;
    loadModelBtn.disabled = true;
    updateModelInfo(null);
    return;
  }

  for (const entry of filtered) {
    const option = document.createElement('option');
    option.value = entry.id;
    const suffix = [
      isCatalogRunnable(entry) ? '' : ' (미지원)',
      isGatedModel(entry) ? ' 🔒' : '',
    ].join('');
    option.textContent = `${formatSizeTag(entry.size)} ${entry.name}${suffix}`;
    modelSelectEl.appendChild(option);
  }

  modelSelectEl.disabled = false;
  const preferred =
    filtered.find((entry) => entry.id === category?.defaultModelId && isCatalogRunnable(entry)) ??
    filtered.find((entry) => isCatalogRunnable(entry)) ??
    filtered[0];

  if (!filtered.some((entry) => entry.id === modelSelectEl.value)) {
    modelSelectEl.value = preferred.id;
  }

  updateModelInfo(getSelectedEntry());
  loadModelBtn.disabled = !isCatalogRunnable(getSelectedEntry());
}

function populateCategoryFilter() {
  categoryOptions = buildCategoryOptions(catalog, catalogMeta);
  taskFilterEl.innerHTML = '';

  for (const {categoryId, count, category} of categoryOptions) {
    const option = document.createElement('option');
    option.value = categoryId;
    const supported = category.status !== 'unsupported' && category.runtime !== 'none';
    const summary = explainCategory(categoryId).summary;
    option.textContent = `${category.label} (${count})${supported ? '' : ' · 준비중'}`;
    option.title = summary;
    taskFilterEl.appendChild(option);
  }

  if (!categoryOptions.some((item) => item.categoryId === activeCategoryId)) {
    activeCategoryId =
      categoryOptions.find((item) => item.categoryId === 'vision-models')?.categoryId ??
      categoryOptions[0]?.categoryId ??
      'vision-models';
  }
  taskFilterEl.value = activeCategoryId;
  renderCategoryDesc(activeCategoryId);
}

function disposeActiveTask() {
  visionTask.dispose();
  chatTask.dispose();
  audioTask.dispose();
  modelLoaded = false;
}

async function loadCatalog() {
  initProgress.start('catalog', 'HF 컬렉션 카탈로그 로드 중...');
  const payload = await fetchCatalog();
  catalog = payload.models ?? payload;
  catalogMeta = payload.meta ?? {categories: []};
  populateCategoryFilter();
  initProgress.complete(
    'catalog',
    `모델 ${catalog.length}개 · 카테고리 ${categoryOptions.length}종`,
  );
  setStatus(`카탈로그 ${catalog.length}개 · 카테고리 ${categoryOptions.length}종`, 'ready');
}

async function loadActiveModel({showPanel = false} = {}) {
  const entry = getSelectedEntry();
  const category = getActiveCategory();
  const entryTask = getEntryTask(entry);
  if (!entry || !category) throw new Error('모델을 선택하세요.');
  if (!isCatalogRunnable(entry)) throw new Error('이 모델은 브라우저에서 아직 지원하지 않습니다.');

  disposeActiveTask();

  const useVision = entryTask.runtime === 'litert' && category.panel === 'vision';
  const useAudio = entryTask.runtime === 'litert' && category.panel === 'audio';
  const useChat =
    entryTask.runtime === 'litert-lm' ||
    (category.panel === 'chat' && isCatalogRunnable(entry) && entry.task === 'text-generation');

  const runtimeReady =
    (useVision || useAudio) &&
    (useVision ? visionTask.isRuntimeReady() : audioTask.isRuntimeReady());
  if (showPanel) {
    initProgress.resetForModelLoad({
      preserveSteps: ['catalog', ...(runtimeReady ? ['runtime'] : [])],
    });
  }

  let modelSource = null;
  const onModelProgress = (progress, detail, meta) => {
    if (meta?.source && meta.source !== modelSource) {
      modelSource = meta.source;
      initProgress.setStepLabel(
        'model-download',
        modelSource === 'local' ? `${entry.name} 로컬 로드` : `${entry.name} 다운로드`,
      );
    }
    initProgress.update('model-download', progress, detail);
  };

  initProgress.setStepLabel('model-download', `${entry.name} 준비`);

  if (useVision) {
    const outputMode = entryTask.outputMode ?? category.outputMode ?? 'auto';
    if (outputMode === 'classification') await visionTask.loadLabels();
    if (!runtimeReady) {
      initProgress.start('runtime', 'LiteRT.js 런타임 준비...');
      await visionTask.ensureRuntime((step, progress, detail) => {
        if (step === 'tfjs') initProgress.update('runtime', 0.3, detail);
        if (step === 'wasm') initProgress.update('runtime', 0.3 + progress * 0.5, detail);
      });
      initProgress.complete('runtime', 'LiteRT.js 준비 완료');
    }

    initProgress.start('model-download', `${entry.name} 확인 중...`);
    await visionTask.loadModel(entry, acceleratorSelect.value, null, onModelProgress);
    initProgress.complete(
      'model-download',
      modelSource === 'local' ? '로컬 로드 완료' : '다운로드 완료',
    );
    initProgress.complete('model-compile', `${entry.name} 컴파일 완료`);
  } else if (useAudio) {
    if (!runtimeReady) {
      initProgress.start('runtime', 'LiteRT.js 런타임 준비...');
      await audioTask.ensureRuntime((step, progress, detail) => {
        if (step === 'tfjs') initProgress.update('runtime', 0.3, detail);
        if (step === 'wasm') initProgress.update('runtime', 0.3 + progress * 0.5, detail);
      });
      initProgress.complete('runtime', 'LiteRT.js 준비 완료');
    }

    initProgress.start('model-download', `${entry.name} 확인 중...`);
    await audioTask.loadModel(entry, audioAcceleratorSelect.value, null, onModelProgress);
    initProgress.complete(
      'model-download',
      modelSource === 'local' ? '로컬 로드 완료' : '다운로드 완료',
    );
    initProgress.complete('model-compile', `${entry.name} 컴파일 완료`);

    const meta = audioTask.getModelMeta();
    audioMetaEl.textContent = meta
      ? `입력 ${meta.inputs.length}개 · 모드 ${meta.mode}` +
        (meta.sampleCount ? ` · ~${meta.sampleCount} samples` : '') +
        ` · ${meta.inputs.map((item) => `${item.name}[${item.shape.join(',')}]`).join(', ')}`
      : '';
  } else if (useChat) {
    initProgress.start('runtime', 'LiteRT-LM 런타임 확인...');
    await chatTask.ensureRuntime();
    initProgress.complete('runtime', 'WebGPU 확인 완료');

    initProgress.start('model-download', `${entry.name} 확인 중...`);
    await chatTask.loadModel(entry, null, onModelProgress);
    initProgress.complete(
      'model-download',
      modelSource === 'local' ? '로컬 로드 완료' : '다운로드 완료',
    );
    initProgress.complete('model-compile', `${entry.name} 엔진 준비 완료`);
  } else {
    throw new Error(`${category.label} 카테고리는 아직 브라우저 실행 UI가 없습니다.`);
  }

  modelLoaded = true;
  if (showPanel) initProgress.hide();

  if (useVision) {
    runBtn.disabled = !previewEl.src;
    setStatus(`${entry.name} 준비 완료 — 이미지로 추론하세요`, 'ready');
    if (previewEl.src) await runVision();
  } else if (useAudio) {
    audioRunBtn.disabled = !selectedAudioFile;
    setStatus(`${entry.name} 준비 완료 — 오디오를 올려 추론하세요`, 'ready');
  } else if (useChat) {
    chatInputEl.disabled = false;
    chatSendBtn.disabled = false;
    appendChatMessage('system', `${entry.name} 로드 완료. 메시지를 입력하세요.`);
    setStatus(`${entry.name} 채팅 준비 완료`, 'ready');
  }
}

async function runVision() {
  if (!visionTask.isReady() || !previewEl.src) return;

  const entry = getSelectedEntry();
  const entryTask = getEntryTask(entry);
  const category = getActiveCategory();
  runBtn.disabled = true;
  setStatus('추론 실행 중...');
  outputOverlayEl.innerHTML = '';
  resultsOutputEl.innerHTML = '';

  try {
    const {outputs, elapsedMs, labels} = await visionTask.runVision(previewEl);
    await renderVisionOutput({
      mode: entryTask.outputMode ?? category.outputMode ?? 'auto',
      outputs,
      labels,
      previewEl,
      overlayEl: outputOverlayEl,
      resultsEl: resultsOutputEl,
    });
    for (const tensor of outputs) tfDisposeSafe(tensor);
    setStatus(`추론 완료 (${elapsedMs}ms)`, 'ready');
  } catch (error) {
    console.error(error);
    resultsOutputEl.textContent = `오류: ${error.message}`;
    setStatus(`오류: ${error.message}`, 'error');
  } finally {
    runBtn.disabled = false;
  }
}

function summarizeAudioOutputs(outputs, meta) {
  const blocks = [];
  blocks.push(
    `<p class="task-hint">입력 모드: <strong>${meta.mode}</strong>` +
      (meta.sampleCount ? ` · 기대 samples ≈ ${meta.sampleCount}` : '') +
      '</p>',
  );

  outputs.forEach((tensor, index) => {
    const data = tensor.dataSync?.() ?? [];
    const shape = Array.from(tensor.shape ?? []);
    const values = Array.from(data);
    const info = meta.outputs?.[index];
    let body = `<div><strong>${info?.name ?? `output_${index}`}</strong> [${shape.join(', ')}]</div>`;

    if (values.length && values.length <= 64) {
      const preview = values.slice(0, 16).map((v) => Number(v).toFixed(4)).join(', ');
      body += `<div>${preview}${values.length > 16 ? ' …' : ''}</div>`;
    } else if (values.length > 64) {
      const top = values
        .map((value, i) => ({value: Number(value), i}))
        .sort((a, b) => b.value - a.value)
        .slice(0, 5);
      body += `<ol>${top
        .map((item) => `<li>#${item.i}: ${item.value.toFixed(4)}</li>`)
        .join('')}</ol>`;
      body += `<div>min ${Math.min(...values).toFixed(4)} · max ${Math.max(...values).toFixed(4)}</div>`;
    }

    blocks.push(`<div class="audio-out">${body}</div>`);
  });

  blocks.push(
    '<p class="task-hint">참고: Whisper 등 ASR은 보통 멜스펙/토크나이저가 필요해 텍스트 결과가 바로 나오지 않을 수 있습니다.</p>',
  );
  return blocks.join('');
}

async function runAudio() {
  if (!audioTask.isReady() || !selectedAudioFile) return;

  audioRunBtn.disabled = true;
  setStatus('오디오 추론 중...');
  audioResultsEl.innerHTML = '';

  try {
    const {outputs, elapsedMs, meta} = await audioTask.runAudio(selectedAudioFile);
    audioResultsEl.innerHTML = summarizeAudioOutputs(outputs, meta);
    for (const tensor of outputs) tfDisposeSafe(tensor);
    setStatus(`추론 완료 (${elapsedMs}ms)`, 'ready');
  } catch (error) {
    console.error(error);
    audioResultsEl.textContent = `오류: ${error.message}`;
    setStatus(`오류: ${error.message}`, 'error');
  } finally {
    audioRunBtn.disabled = !selectedAudioFile || !modelLoaded;
  }
}

function tfDisposeSafe(tensor) {
  try {
    tensor.dispose?.();
  } catch {
    // ignore
  }
}

function appendChatMessage(role, text) {
  const div = document.createElement('div');
  div.className = `chat-msg chat-msg-${role}`;
  div.textContent = text;
  chatLogEl.appendChild(div);
  chatLogEl.scrollTop = chatLogEl.scrollHeight;
  return div;
}

async function onChatSubmit(event) {
  event.preventDefault();
  const text = chatInputEl.value.trim();
  if (!text || !chatTask.isReady()) return;

  chatInputEl.value = '';
  chatInputEl.disabled = true;
  chatSendBtn.disabled = true;
  appendChatMessage('user', text);

  const aiEl = appendChatMessage('assistant', '');
  aiEl.textContent = '생성 중…';

  try {
    setStatus('응답 생성 중...');
    await chatTask.sendMessageStreaming(text, (_chunk, fullText) => {
      aiEl.textContent = fullText;
      chatLogEl.scrollTop = chatLogEl.scrollHeight;
    });
    setStatus('응답 완료', 'ready');
  } catch (error) {
    console.error(error);
    aiEl.textContent = `오류: ${error.message}`;
    setStatus(`오류: ${error.message}`, 'error');
  } finally {
    chatInputEl.disabled = false;
    chatSendBtn.disabled = false;
    chatInputEl.focus();
  }
}

function loadSampleImage() {
  return new Promise((resolve) => {
    initProgress.start('sample', '샘플 이미지 로드...');
    previewEl.onload = () => {
      initProgress.complete('sample', '샘플 이미지 준비');
      resolve(true);
    };
    previewEl.onerror = () => {
      previewEl.removeAttribute('src');
      initProgress.complete('sample', '샘플 없음');
      resolve(false);
    };
    previewEl.src = DEFAULT_IMAGE;
  });
}

function onTaskChange() {
  activeCategoryId = taskFilterEl.value;
  renderCategoryDesc(activeCategoryId);
  showCategoryPanel(activeCategoryId);
  disposeActiveTask();
  modelLoaded = false;
  chatLogEl.innerHTML = '';
  chatInputEl.disabled = true;
  chatSendBtn.disabled = true;
  runBtn.disabled = true;
  audioRunBtn.disabled = true;
  audioResultsEl.innerHTML = '';
  audioMetaEl.textContent = '';
  outputOverlayEl.innerHTML = '';
  resultsOutputEl.innerHTML = '';
  refreshModelSelect();
  setStatus(`${getActiveCategory()?.label ?? ''} — 모델을 로드하세요`);
}

async function bootstrap() {
  try {
    await loadCatalog();
    showCategoryPanel(activeCategoryId);
    refreshModelSelect();

    initProgress.start('runtime', '초기 설정...');
    initProgress.complete('runtime', '카테고리를 선택하고 모델을 로드하세요');

    const entry = getSelectedEntry();
    if (getActiveCategory()?.panel === 'vision' && entry && isCatalogRunnable(entry)) {
      await loadActiveModel();
      const hasSample = await loadSampleImage();
      runBtn.disabled = !hasSample || !modelLoaded;
      if (hasSample && modelLoaded) await runVision();
    }

    initProgress.hide();
    setStatus(`${getActiveCategory()?.label} — 모델 로드 후 테스트하세요`);

    taskFilterEl.addEventListener('change', onTaskChange);
    modelSearchEl.addEventListener('input', refreshModelSelect);
    modelSelectEl.addEventListener('change', () => {
      const entry = getSelectedEntry();
      updateModelInfo(entry);
      loadModelBtn.disabled = !isCatalogRunnable(entry);
    });
    loadModelBtn.addEventListener('click', () => {
      loadActiveModel({showPanel: true}).catch((error) => {
        console.error(error);
        initProgress.fail('model-compile', error.message);
        setStatus(error.message, 'error');
      });
    });
    acceleratorSelect.addEventListener('change', () => {
      if (getActiveCategory().panel === 'vision' && modelLoaded) {
        loadActiveModel({showPanel: true}).catch((error) => {
          console.error(error);
          setStatus(error.message, 'error');
        });
      }
    });
    audioAcceleratorSelect.addEventListener('change', () => {
      if (getActiveCategory().panel === 'audio' && modelLoaded) {
        loadActiveModel({showPanel: true}).catch((error) => {
          console.error(error);
          setStatus(error.message, 'error');
        });
      }
    });
    fileInput.addEventListener('change', (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      previewEl.src = URL.createObjectURL(file);
      runBtn.disabled = !modelLoaded;
      outputOverlayEl.innerHTML = '';
      resultsOutputEl.innerHTML = '';
    });
    audioFileInput.addEventListener('change', (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      selectedAudioFile = file;
      audioPreviewEl.src = URL.createObjectURL(file);
      audioRunBtn.disabled = !modelLoaded;
      audioResultsEl.innerHTML = '';
    });
    runBtn.addEventListener('click', runVision);
    audioRunBtn.addEventListener('click', runAudio);
    chatFormEl.addEventListener('submit', onChatSubmit);
  } catch (error) {
    console.error(error);
    initProgress.fail('catalog', `초기화 실패: ${error.message}`);
    setStatus(`초기화 실패: ${error.message}`, 'error');
  }
}

bootstrap();
