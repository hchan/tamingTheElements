/**
 * On-demand PC gate after a push refusal (2026-12-22): the 02:00 push refused only because an open PC gate red sat in the push range
 * with no green at a descendant, and the PC gate tick is quiet 22:30-07:00, so no green could follow before the 05:00 slot.
 * Pure decision: submit ONE `pc:gate submit --force` per night when every blocker is an open red with no descendant green.
 * Tests: tests/repo/push-slot-ondemand.test.ts.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { OPEN_RED_BLOCKER_RE, supersedingGreen, type IsAncestor, type PushBlockRow } from './nightly-pc-gate';

export type OnDemandDecision = { action: 'none'; why: string } | { action: 'submit' };

/** `night` is the local night key (nightKey); `recordedNight` the key stored by the last submission. Pure. */
export function onDemandGateDecision(f: { blockers: readonly string[]; rows: readonly PushBlockRow[]; isAncestor: IsAncestor; night: string; recordedNight: string | undefined }): OnDemandDecision {
  if (f.blockers.length === 0) return { action: 'none', why: 'no blockers' };
  if (!f.blockers.every((b) => OPEN_RED_BLOCKER_RE.test(b))) return { action: 'none', why: 'a blocker is not an open PC gate red' };
  if (f.blockers.some((b) => supersedingGreen(b, f.rows, f.isAncestor) !== undefined)) return { action: 'none', why: 'a descendant green exists' };
  if (f.recordedNight === f.night) return { action: 'none', why: 'already submitted tonight' };
  return { action: 'submit' };
}

/** Local date (YYYY-MM-DD) of the night's 22:00 start. */
export const nightKey = (nightStartMs: number): string => {
  const d = new Date(nightStartMs);
  return `${String(d.getFullYear())}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const markerPath = (statusDir: string): string => join(statusDir, 'ondemand-gate-night.json');

export function readOnDemandNight(statusDir: string): string | undefined {
  try { return existsSync(markerPath(statusDir)) ? (JSON.parse(readFileSync(markerPath(statusDir), 'utf8')) as { night?: string }).night : undefined; } catch { return undefined; }
}

export function recordOnDemandNight(statusDir: string, night: string): void {
  writeFileSync(markerPath(statusDir), `${JSON.stringify({ night })}\n`);
}
