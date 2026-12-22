/**
 * rc 9 (merge:queue refuses a branch that deletes test files) self-heal for the serial runner. A branch cut before a test file
 * existed shows that file as deleted against main. When every deleted path exists on main and the branch never touched it,
 * the runner merges main into the branch worktree, restores those paths from main and requeues the row once.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gatherRc21Facts, rc21Fixes } from './mq-rc21-hints';

/** Deleted paths are healable only when there is at least one, every one exists on main and the branch never touched any. */
export function healable(deleted: readonly string[], onMain: (p: string) => boolean, touched: (p: string) => boolean): boolean {
  return deleted.length > 0 && deleted.every((p) => onMain(p) && !touched(p));
}

export interface HealDeps {
  deleted: (branch: string) => string[];
  onMain: (p: string) => boolean;
  touchedByBranch: (branch: string, p: string) => boolean;
  worktreeOf: (branch: string) => string | undefined;
  /** Merge main into the worktree's branch; false (and the merge aborted) on any failure. */
  mergeMain: (wt: string) => boolean;
  /** Restore the paths from main and commit; false on failure. */
  restore: (wt: string, paths: string[]) => boolean;
}

/** True when the branch was healed and its row should be re-run once. */
export function healDeletedTests(branch: string, d: HealDeps): boolean {
  const deleted = d.deleted(branch);
  if (!healable(deleted, d.onMain, (p) => d.touchedByBranch(branch, p))) return false;
  const wt = d.worktreeOf(branch);
  if (!wt) return false;
  if (!d.mergeMain(wt)) return false;
  return d.restore(wt, deleted);
}

export interface RetryDeps {
  worktreeOf: (branch: string) => string | undefined;
  mergeMain: (wt: string) => boolean;
}

/** rc 20 (silent revert): merge main into the branch once and requeue. True when the row should be re-run; a second rc 20 for the same branch returns false. */
export function retrySilentRevert(branch: string, retried: Set<string>, d: RetryDeps): boolean {
  if (retried.has(branch)) return false;
  retried.add(branch);
  const wt = d.worktreeOf(branch);
  return wt !== undefined && d.mergeMain(wt);
}

export interface Rc21HealDeps {
  worktreeOf: (branch: string) => string | undefined;
  /** Repo to read facts from (the runner's checkout) and the base ref. */
  cwd: string;
  base: string;
  today: string;
}

/**
 * rc 21 heal: when the new reds match one of the two known fixes (missing `added:` in a done idea, stale ideas/in-progress citation
 * in tests/e2e), apply it in the branch worktree as one commit. True when committed and the row should be re-run; at most one heal
 * attempt per branch per run (`healed21`); never touches main; any other red heals nothing.
 */
export function healRc21(branch: string, reds: readonly string[], healed21: Set<string>, d: Rc21HealDeps): boolean {
  if (healed21.has(branch)) return false;
  const fixes = rc21Fixes(reds, gatherRc21Facts(d.cwd, d.base, branch));
  if (fixes.addedTo.length === 0 && fixes.rewrites.length === 0) return false;
  healed21.add(branch);
  const wt = d.worktreeOf(branch);
  if (!wt || git(['status', '--porcelain'], wt).out.trim() !== '') return false;
  const touched: string[] = [];
  for (const f of fixes.addedTo) {
    const p = join(wt, f);
    const t = readFileSync(p, 'utf8');
    if (/^added: \d{4}-\d{2}-\d{2}$/m.test(t)) continue;
    const m = /^---\r?\n/.exec(t);
    writeFileSync(p, m ? `${m[0]}added: ${d.today}\n${t.slice(m[0].length)}` : `---\nadded: ${d.today}\n---\n\n${t}`);
    touched.push(f);
  }
  for (const r of fixes.rewrites) {
    const p = join(wt, r.file);
    const t = readFileSync(p, 'utf8');
    if (!t.includes(r.from)) continue;
    writeFileSync(p, t.split(r.from).join(r.to));
    touched.push(r.file);
  }
  if (touched.length === 0) return false;
  if (!git(['add', '--', ...touched], wt).ok) return false;
  return git(['commit', '-m', 'Fix known rc21 red (mq rc21 auto-heal)', '-m', 'Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>'], wt).ok;
}

/** rc 8 (stale fork: main moved past the fork limit while the row waited): same once-per-branch merge-main retry as rc 20. mergeMain aborts on conflict, so a conflicting branch falls through to the normal drop. */
export const retryStaleFork = retrySilentRevert;

const git = (args: string[], cwd?: string): { ok: boolean; out: string } => {
  const r = spawnSync('git', args, { encoding: 'utf8', cwd });
  return { ok: r.status === 0, out: r.stdout ?? '' };
};

export const gitHealDeps: HealDeps = {
  deleted: (b) => git(['diff', '--name-only', '--diff-filter=D', `main...${b}`]).out.split('\n').filter(Boolean),
  onMain: (p) => git(['cat-file', '-e', `main:${p}`]).ok,
  touchedByBranch: (b, p) => git(['log', '--format=%H', `main..${b}`, '--', p]).out.trim() !== '',
  worktreeOf: (b) => git(['worktree', 'list', '--porcelain']).out.split('\n\n').find((blk) => blk.includes(`branch refs/heads/${b}`))?.match(/^worktree (.+)$/m)?.[1],
  mergeMain: (wt) => {
    if (git(['status', '--porcelain'], wt).out.trim() !== '') return false;
    if (git(['merge', '--no-edit', 'main'], wt).ok) return true;
    git(['merge', '--abort'], wt);
    return false;
  },
  restore: (wt, paths) => {
    if (!git(['checkout', 'main', '--', ...paths], wt).ok) return false;
    if (git(['diff', '--cached', '--quiet'], wt).ok) return true; // the merge already brought them back
    return git(['commit', '-m', 'Restore test files from main (mq rc9 auto-heal)'], wt).ok;
  },
};
