/**
 * Base-contamination precheck for check:pc. A worktree cut while merge:queue had a red merge on main (rc=21, main later reset)
 * keeps the rolled-back commits; its ~10 min PC run then fails on a test outside its diff. mq-add-guard.ts already refuses such a
 * branch, but only after the PC run. This runs the same two checks (recorded reverted tips in mq-reverted-shas.txt, merges in
 * main's reflog) before the submit. Pure functions plus a git seam; MQ_ADD_ALLOW_REVERTED=1 / MQ_ADD_ALLOW_ROLLED_BACK=1 override.
 */
import { existsSync, readFileSync } from 'node:fs';
import { revertedFile, revertedRefusal } from './mq-reverted-shas';
import { rolledBackRefusal } from './rolled-back-merges';

export const RECOVERY_HINT = 'Recovery: `git reset --hard main`, then cherry-pick your own commits (`git log --no-merges <old-tip> --not main`).';

/** Refusal text (first line + recovery hint) for `branch` in `repo`, or undefined when the history is clean. */
export function baseContaminationRefusal(repo: string, branch: string, env: NodeJS.ProcessEnv = process.env): string | undefined {
  const f = revertedFile(env);
  const reverted = env.MQ_ADD_ALLOW_REVERTED === '1' || !existsSync(f) ? undefined : revertedRefusal(repo, branch, readFileSync(f, 'utf8'));
  const merges = env.MQ_ADD_ALLOW_REVERTED === '1' ? undefined : rolledBackRefusal(repo, branch, env);
  // Only the "contains reverted commits" wording is contamination; "its own tip was reverted" is a re-queue matter for mq-add.
  const own = reverted?.includes('its tip ') ? undefined : reverted;
  const hit = own ?? merges;
  return hit ? `check:pc: REFUSED, base contaminated by a merge-queue rollback.\n${hit.replace(/^mq-add: /, '')}\n${RECOVERY_HINT}` : undefined;
}
