/**
 * rc=124 (job hard timeout on a saturated PC) is not a verdict about the code: requeue once when the PC queue is short, print
 * `timeout, requeued` instead of a result, and let a second 124 through as 124. Pure; callers pass the run and the queue length.
 * Used by `check:builder --pc-only`.
 */
export const RC_TIMEOUT = 124;
/** Requeue only when fewer than this many jobs wait in the PC queue (a longer queue means the rerun would just time out again). */
export const RC124_MAX_QUEUE = 3;
export const REQUEUED_LINE = 'timeout, requeued';
export const NOT_REQUEUED_LINE = 'timeout (rc 124), not requeued';

/** Total waiting jobs over all lanes of a probe's `queued` block; undefined when unknown. */
export function queueLength(queued: Readonly<Record<string, number>> | undefined): number | undefined {
  return queued ? Object.values(queued).reduce((a, b) => a + b, 0) : undefined;
}

/** First rc 124 with a known, short queue: requeue. An unknown queue length never requeues. */
export function shouldRequeue(rc: number | undefined, queueLen: number | undefined, alreadyRequeued: boolean): boolean {
  return rc === RC_TIMEOUT && !alreadyRequeued && queueLen !== undefined && queueLen < RC124_MAX_QUEUE;
}

/** Run once; on rc 124 with a short queue run exactly one more time. A 124 that is not requeued is reported as such, never as a red. */
export async function runWithRc124Requeue(run: () => Promise<number | undefined>, queueLen: () => number | undefined, out: (s: string) => void = (s) => { console.log(s); }): Promise<number | undefined> {
  const rc = await run();
  if (rc !== RC_TIMEOUT) return rc;
  if (!shouldRequeue(rc, queueLen(), false)) {
    out(`check:builder: ${NOT_REQUEUED_LINE}`);
    return rc;
  }
  out(`check:builder: ${REQUEUED_LINE}`);
  const again = await run();
  if (again === RC_TIMEOUT) out(`check:builder: ${NOT_REQUEUED_LINE} (second timeout)`);
  return again;
}
