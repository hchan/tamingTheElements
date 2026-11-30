/**
 * Stale-base guard of `gate:fast` (owner, 2026-11-30): a worktree forked far behind main gets reds main already fixed.
 * Pure verdict plus a thin git wrapper; the limit is the merge-queue one (MAX_FORK_BEHIND).
 */
import { MAX_FORK_BEHIND, forkBehind } from './merge-queue-pure';

export const EXIT_GATE_STALE_BASE = 9;
export const ALLOW_STALE_ENV = 'TTE_GATE_ALLOW_STALE';

export interface StaleBaseVerdict {
  /** True when the gate must not run. */
  refuse: boolean;
  /** Line to print, or undefined when the base is fresh enough. */
  message: string | undefined;
}

/** Verdict for `behind` first-parent commits between HEAD and main; `allow` (env opt-out) turns the refusal into a warning. */
export function staleBaseVerdict(behind: number, allow: boolean, gate = 'gate:fast', max = MAX_FORK_BEHIND): StaleBaseVerdict {
  if (behind <= max) return { refuse: false, message: undefined };
  const fact = `${gate}: base is ${String(behind)} first-parent commits behind main (limit ${String(max)}); reds main already fixed may show up.`;
  if (allow) return { refuse: false, message: `WARNING ${fact} Continuing because ${ALLOW_STALE_ENV}=1.` };
  return { refuse: true, message: `${fact} Rebase first: git rebase main (or git checkout -B <branch> main if you have no commits), or set ${ALLOW_STALE_ENV}=1 to run anyway.` };
}

/** Reads the distance from git (cwd = worktree); an unreadable main (no such ref) counts as fresh. */
export function checkStaleBase(cwd: string, env: NodeJS.ProcessEnv = process.env, gate = 'gate:fast'): StaleBaseVerdict {
  let behind = 0;
  try {
    behind = forkBehind('HEAD', cwd, 'main');
  } catch {
    /* no main ref: nothing to compare */
  }
  return staleBaseVerdict(behind, env[ALLOW_STALE_ENV] === '1', gate);
}
