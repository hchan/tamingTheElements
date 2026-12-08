/** Pure: the STALE marker and the fresh-submit hint for `pc:gate status` (idea pc-gate-status-start-fresh-when-stale). */
import { inNightlyWindow } from './pc-gate-logic';
export type StaleInput = { state: string | null; sha: string | null; pendingSince?: number | null };
export const SLOT_MS = 60 * 60_000;

/** True when a pending or failed (red, not-run) status refers to a sha that is no longer main HEAD. */
export function isStaleStatus(s: StaleInput, mainSha: string | undefined): boolean {
  if (!mainSha || !s.sha || s.sha === mainSha) return false;
  return s.state === 'pending' || s.state === 'red' || s.state === 'not-run' || s.state === 'unreachable';
}

/** Hint line telling how to start a fresh run for main HEAD, or null when the status is current. */
export function freshSubmitHint(s: StaleInput, mainSha: string | undefined, now: Date = new Date()): string | null {
  if (!isStaleStatus(s, mainSha) || !mainSha) return null;
  const head = `pc-gate: STALE ${s.state ?? ''} sha ${(s.sha ?? '').slice(0, 7)} is not main ${mainSha.slice(0, 7)}`;
  if (inNightlyWindow(now)) return `${head}; quiet hours until 07:00; the tick resubmits after`;
  if (s.state === 'pending' && s.pendingSince != null && now.getTime() - s.pendingSince > SLOT_MS) {
    return `${head}; ACTION: pending ${String(Math.round((now.getTime() - s.pendingSince) / 60_000))} min, over one slot: run pnpm pc:gate tick (cancels a stale queued job and resubmits on main); if it stays, pnpm pc:gate submit --force`;
  }
  if (s.state === 'pending') return `${head}; no action needed: the tick replaces or collects it automatically`;
  return `pc-gate: STALE ${s.state ?? ''} sha ${(s.sha ?? '').slice(0, 7)} is not main ${mainSha.slice(0, 7)}; start fresh: pnpm pc:gate submit --force`;
}
