/** rc=124 (job hit its time limit on a saturated PC) is a rerun, not a verdict: requeue once per sha. Pure helper used by pc-gate-collect. */
export const TIMEOUT_RC = 124;

export interface RequeueFacts { rc: number | undefined; sha: string | null; requeuedSha: string | null | undefined }

/** True for a first rc=124 of this sha; a second timeout of the same sha stays a plain not-run so it cannot loop. */
export function shouldRequeueTimeout(f: RequeueFacts): boolean {
  return f.rc === TIMEOUT_RC && !!f.sha && f.requeuedSha !== f.sha;
}
export const TIMEOUT_REQUEUED_LINE = 'pc-gate: timeout, requeued';
