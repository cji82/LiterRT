export {
  isReady,
  isRuntimeReady,
  ensureRuntime,
  loadLabels,
  loadModel,
  dispose,
} from './vision-task.js';

import * as visionTask from './vision-task.js';

/** @deprecated use visionTask.runVision */
export async function classifyImage(imageEl) {
  const {outputs, elapsedMs, labels} = await visionTask.runVision(imageEl);
  const primary = outputs[0];
  const classes = primary.shape.at(-1) ?? primary.size;
  const topK = Math.min(5, classes);
  const top = (await import('@tensorflow/tfjs')).topk(primary.reshape([-1]), topK);
  const values = await top.values.data();
  const indices = await top.indices.data();

  const results = [];
  for (let i = 0; i < topK; i++) {
    results.push({
      label: labels?.[indices[i]] ?? `class_${indices[i]}`,
      score: values[i],
    });
  }

  return {results, elapsedMs};
}
