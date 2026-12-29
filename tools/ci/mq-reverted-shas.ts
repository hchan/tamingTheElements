/**
 * Reverted-merge memory of the merge queue. When `merge:queue` reverts a merge with rc=21 (cross-test red; main is reset to the
 * pre-merge sha) it appends the branch tip the merge brought in to `<mqDir>/mq-reverted-shas.txt` (override: MQ_REVERTED_SHAS_FILE):
 * `<sha>  # branch=<name> rc=21`. mq-add-guard.ts then refuses (a) another branch that contains a listed sha not on main (it ran
 * `git merge main` while the reverted merge was briefly there), (b) the same branch re-queued with the tip it was reverted at.
 * The file lives in the runtime dir, not the repo: writing a tracked file in the main checkout would dirty main.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mqDir } from './mq-dir';

export interface RevertedEntry { sha: string; branch: string }

export function revertedFile(env: NodeJS.ProcessEnv = process.env): string {
  return env.MQ_REVERTED_SHAS_FILE || join(mqDir(env), 'mq-reverted-shas.txt');
}

export function parseReverted(text: string): RevertedEntry[] {
  const out: RevertedEntry[] = [];
  for (const l of text.split('\n')) {
    const m = /^([0-9a-f]{7,40})\s+#\s*branch=(\S+)/.exec(l.trim());
    if (m) out.push({ sha: m[1] as string, branch: m[2] as string });
  }
  return out;
}

function git(repo: string, ...a: string[]): string {
  return execFileSync('git', a, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60_000, maxBuffer: 64 * 1024 * 1024 }).trim();
}

/** Call BEFORE main is reset: records the branch tip (second parent of the merge commit). Returns the sha, or undefined for a non-merge commit. */
export function recordRevertedMerge(repo: string, mergeSha: string, branch: string, file: string = revertedFile()): string | undefined {
  let tip: string;
  try { tip = git(repo, 'rev-parse', `${mergeSha}^2`); } catch { return undefined; }
  if (!parseReverted(existsSync(file) ? readFileSync(file, 'utf8') : '').some((e) => e.sha === tip && e.branch === branch)) {
    appendFileSync(file, `${tip}  # branch=${branch} rc=21\n`);
  }
  return tip;
}

/** Refusal text for `branch`, or undefined. */
export function revertedRefusal(repo: string, branch: string, text: string): string | undefined {
  const entries = parseReverted(text);
  const tip = git(repo, 'rev-parse', branch);
  const own = entries.find((e) => e.branch === branch && tip.startsWith(e.sha));
  if (own) return `mq-add: REFUSED ${branch}: its tip ${tip.slice(0, 9)} was reverted by the queue (rc=21, cross-test red) and has no new commits since; fix the red, commit, then re-queue (MQ_ADD_ALLOW_REVERTED=1 overrides).`;
  const others = entries.filter((e) => e.branch !== branch);
  if (others.length === 0) return undefined;
  // One listing for all entries: the branch's commits that are not on main. A sha no longer in the repo is in no list.
  const offMain = git(repo, 'rev-list', `main..${branch}`, '--').split('\n');
  const carried = new Set(offMain);
  const hits = others.filter((e) => (e.sha.length === 40 ? carried.has(e.sha) : offMain.some((c) => c.startsWith(e.sha))));
  if (hits.length === 0) return undefined;
  return `mq-add: REFUSED ${branch}: contains merge-queue-reverted commit(s) not on main (rc=21):\n${hits.map((e) => `  ${e.sha.slice(0, 9)} (branch ${e.branch})`).join('\n')}\nRebuild by cherry-picking \`git log --no-merges main..${branch}\` onto fresh main (MQ_ADD_ALLOW_REVERTED=1 overrides).`;
}

/** Merge-time twin of `revertedRefusal`: the same rules, worded for merge:queue (EXIT_REVERTED_SHA). MQ_ADD_ALLOW_REVERTED=1 overrides, as at mq-add. */
export function premergeRevertedRefusal(repo: string, branch: string, text: string, env: NodeJS.ProcessEnv = process.env): string | undefined {
  if (env.MQ_ADD_ALLOW_REVERTED === '1') return undefined;
  return revertedRefusal(repo, branch, text)?.replace(/^mq-add: REFUSED/, 'merge:queue: REFUSED (queued before the revert)');
}
