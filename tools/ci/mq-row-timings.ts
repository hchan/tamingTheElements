/** Per-row timing lines for the merge-queue runner log: `mq-time:` (runner, whole row) and `mq-step:` (merge-queue.ts steps). Pure formatters plus one clock-injectable helper. */
export type Clock = () => number;

const secs = (ms: number): string => (ms / 1000).toFixed(1);

export function startLine(branch: string, nowMs: number): string {
  return `mq-time: ${branch} start=${new Date(nowMs).toISOString()}`;
}

export function endLine(branch: string, nowMs: number, startMs: number): string {
  return `mq-time: ${branch} end=${new Date(nowMs).toISOString()} total=${secs(nowMs - startMs)}s`;
}

export function stepLine(branch: string, step: string, durationMs: number): string {
  return `mq-step: ${branch} ${step} ${secs(durationMs)}s`;
}

/** Runs `fn`, then emits one `mq-step:` line with its duration (also when it throws). */
export function timedStep<T>(branch: string, step: string, fn: () => T, emit: (l: string) => void = (l) => console.log(l), clock: Clock = Date.now): T {
  const t0 = clock();
  try {
    return fn();
  } finally {
    emit(stepLine(branch, step, clock() - t0));
  }
}
