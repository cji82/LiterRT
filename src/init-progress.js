const STEP_WEIGHTS = {
  catalog: 5,
  runtime: 20,
  'model-download': 40,
  'model-compile': 25,
  sample: 5,
};

export const INIT_STEPS = [
  {id: 'catalog', label: 'litert-community 카탈로그'},
  {id: 'runtime', label: '런타임 준비'},
  {id: 'model-download', label: '모델 다운로드'},
  {id: 'model-compile', label: '모델 컴파일 / 엔진 초기화'},
  {id: 'sample', label: '샘플 준비'},
];

export function createInitProgress(rootEl) {
  const panelEl = rootEl.querySelector('#init-panel');
  const barEl = rootEl.querySelector('#progress-bar');
  const percentEl = rootEl.querySelector('#init-percent');
  const detailEl = rootEl.querySelector('#init-detail');
  const stepsEl = rootEl.querySelector('#init-steps');

  const stepEls = new Map();
  for (const step of INIT_STEPS) {
    const li = document.createElement('li');
    li.dataset.step = step.id;
    li.innerHTML = `<span class="step-icon">○</span><span class="step-label">${step.label}</span>`;
    stepsEl.appendChild(li);
    stepEls.set(step.id, li);
  }

  let completedWeight = 0;
  let activeStepId = null;
  let activeStepWeight = 0;
  let activeStepProgress = 0;

  function render() {
    const total = Object.values(STEP_WEIGHTS).reduce((sum, weight) => sum + weight, 0);
    const current = completedWeight + activeStepWeight * activeStepProgress;
    const percent = Math.min(100, Math.round((current / total) * 100));

    barEl.style.width = `${percent}%`;
    percentEl.textContent = `${percent}%`;
  }

  function setStepState(stepId, state) {
    const el = stepEls.get(stepId);
    if (!el) return;

    el.classList.remove('active', 'done', 'error');
    if (state) el.classList.add(state);

    const icon = el.querySelector('.step-icon');
    icon.textContent = state === 'done' ? '✓' : state === 'error' ? '!' : state === 'active' ? '…' : '○';
  }

  return {
    start(stepId, detail = '') {
      if (activeStepId && activeStepId !== stepId) {
        completedWeight += activeStepWeight;
      }

      activeStepId = stepId;
      activeStepWeight = STEP_WEIGHTS[stepId] ?? 0;
      activeStepProgress = 0;

      for (const step of INIT_STEPS) {
        if (step.id === stepId) {
          setStepState(step.id, 'active');
        } else if (stepEls.get(step.id)?.classList.contains('done')) {
          continue;
        } else if (
          INIT_STEPS.findIndex((item) => item.id === step.id) <
          INIT_STEPS.findIndex((item) => item.id === stepId)
        ) {
          setStepState(step.id, 'done');
        } else {
          setStepState(step.id, null);
        }
      }

      detailEl.textContent = detail;
      render();
    },

    update(stepId, progress, detail = '') {
      if (stepId !== activeStepId) this.start(stepId, detail);
      activeStepProgress = Math.max(0, Math.min(1, progress));
      if (detail) detailEl.textContent = detail;
      render();
    },

    complete(stepId, detail = '') {
      this.start(stepId, detail);
      activeStepProgress = 1;
      completedWeight += activeStepWeight;
      activeStepId = null;
      activeStepWeight = 0;
      activeStepProgress = 0;
      setStepState(stepId, 'done');
      if (detail) detailEl.textContent = detail;
      render();
    },

    fail(stepId, detail) {
      setStepState(stepId, 'error');
      detailEl.textContent = detail;
      panelEl.classList.add('error');
    },

    hide(delayMs = 600) {
      panelEl.classList.add('done');
      setTimeout(() => {
        panelEl.hidden = true;
      }, delayMs);
    },

    show() {
      panelEl.hidden = false;
      panelEl.classList.remove('done', 'error');
    },

    resetForModelLoad({preserveSteps = []} = {}) {
      const total = Object.values(STEP_WEIGHTS).reduce((sum, weight) => sum + weight, 0);

      completedWeight = 0;
      activeStepId = null;
      activeStepWeight = 0;
      activeStepProgress = 0;

      for (const step of INIT_STEPS) {
        if (preserveSteps.includes(step.id)) {
          setStepState(step.id, 'done');
          completedWeight += STEP_WEIGHTS[step.id] ?? 0;
        } else {
          setStepState(step.id, null);
        }
      }

      const percent = Math.min(100, Math.round((completedWeight / total) * 100));
      barEl.style.width = `${percent}%`;
      percentEl.textContent = `${percent}%`;
      detailEl.textContent = '';
      panelEl.hidden = false;
      panelEl.classList.remove('done', 'error');
    },

    setStepLabel(stepId, label) {
      const el = stepEls.get(stepId);
      if (!el) return;
      el.querySelector('.step-label').textContent = label;
    },
  };
}

export async function fetchWithProgress(url, onProgress) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`다운로드 실패: ${response.status}`);
  }

  const total = Number(response.headers.get('content-length')) || 0;
  const reader = response.body.getReader();
  const chunks = [];
  let loaded = 0;

  while (true) {
    const {done, value} = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    onProgress({loaded, total});
  }

  const buffer = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    buffer.set(chunk, offset);
    offset += chunk.length;
  }

  return buffer;
}

export {formatBytes} from './format-bytes.js';
