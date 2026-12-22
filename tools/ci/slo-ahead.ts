// Commits-ahead check (coordinator-loop.md rule 11, owner 2026-12-15): origin/main falling far behind local main is an SLO finding;
// at the breach the coordinator tick starts an on-demand PC gate:commit and full e2e instead of waiting for the 23:00 slot.
import type { Finding } from './slo-logic';

export const AHEAD_WARN = 150;
export const AHEAD_BREACH = 200;
export const AHEAD_STAGE = 'ahead';
/** The on-demand run the finding names (and the coordinator tick performs at the breach). */
export const AHEAD_NEXT = 'on-demand run now: 1) pnpm pc:gate submit --force (gate:commit, high priority); 2) pnpm nightly:submit (full e2e, only when none is pending); fix reds via the verify-fix loop, then 3) pnpm push:main <sha> on green evidence';

/** The finding for `n` commits on main not on origin/main; undefined below the warn threshold. */
export function aheadFinding(n: number): Finding | undefined {
  if (!Number.isFinite(n) || n < AHEAD_WARN) return undefined;
  const level = n >= AHEAD_BREACH ? 'breach' : 'warn';
  return { stage: AHEAD_STAGE, missed: n, level, cause: `ahead: main is ${String(n)} commits ahead of origin/main (warn ${String(AHEAD_WARN)}, breach ${String(AHEAD_BREACH)})`, next: AHEAD_NEXT, acked: false };
}

/** True when the slo:check output carries the ahead breach line (acked or not: the pending-job guards stop a double submit). */
export const aheadBreachIn = (sloOut: string): boolean => sloOut.split('\n').some((l) => new RegExp(`^SLO (BREACH|ESCALATE) ${AHEAD_STAGE} x`).test(l.trim()));
