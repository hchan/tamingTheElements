/** Pure verdict for pool:check: a claim older than 10 min whose worktree shows no recent activity reads "claimed, not launched (Nh Mm old)" (text only; no exit code changes). */
import { claimAgeText, type Claim } from './pool-lock-verdict';

export const ORPHAN_MIN_AGE_MS = 10 * 60_000;

/** `claimed, not launched (1h05m old)` when the claim is over ORPHAN_MIN_AGE_MS old and its worktree has no activity within that window (or is gone); else undefined. */
export function orphanNote(c: Claim, now: number, lastActivity: (worktree: string) => number | undefined): string | undefined {
  const age = now - c.since;
  if (age <= ORPHAN_MIN_AGE_MS) return undefined;
  const act = lastActivity(c.worktree);
  if (act !== undefined && now - act <= ORPHAN_MIN_AGE_MS) return undefined;
  return `claimed, not launched (${claimAgeText(age)} old)`;
}
