/** Worktree helpers of `merge:queue` (moved out of merge-queue.ts, no behaviour change): stale-fork rebase with ledger/ideas auto-resolve, and post-merge worktree removal. */
import { spawnSync, execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, lstatSync, mkdirSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, basename, resolve } from 'node:path';
import { busyFromLsof, cleanupPlan, OWED_LEDGER, parseMergeTreeConflicts, resolveIdeasRebase, resolveLedgerConflict, type RefreshResult } from './merge-queue-pure';
import type { Args } from './merge-queue-args';
import { syncCleanTree, type TreeGit } from './clean-tree-test';

const git = (args: string[]): string => execFileSync('git', args, { encoding: 'utf8' });

/** True when `branch` is checked out in some worktree. */
export function branchHasWorktree(branch: string, cwd?: string): boolean {
  return execFileSync('git', ['worktree', 'list', '--porcelain'], { encoding: 'utf8', cwd }).split('\n').includes(`branch refs/heads/${branch}`);
}

/**
 * Checkout-free refresh of a worktree-less branch: `git merge-tree --write-tree branch main`, and when clean a merge commit (parents branch, main)
 * moved in with an atomic update-ref that names the old sha. On conflicts nothing is written and the conflicting files are returned.
 */
export function refreshWithoutWorktree(branch: string, cwd?: string, into = 'HEAD'): RefreshResult {
  const run = (a: string[]) => spawnSync('git', a, { encoding: 'utf8', cwd });
  const old = run(['rev-parse', '--verify', `refs/heads/${branch}`]).stdout.trim();
  const mt = run(['merge-tree', '--write-tree', '--name-only', branch, into]);
  if (mt.status === 1) return { ok: false, conflicts: parseMergeTreeConflicts(mt.stdout) };
  const tree = mt.stdout.split('\n')[0]?.trim() ?? '';
  if (mt.status !== 0 || !old || !tree) return { ok: false, conflicts: [] };
  const c = run(['commit-tree', tree, '-p', branch, '-p', into, '-m', `Merge main into ${branch} (refresh fork point for merge:queue)`]).stdout.trim();
  if (!c) return { ok: false, conflicts: [] };
  return run(['update-ref', `refs/heads/${branch}`, c, old]).status === 0 ? { ok: true } : { ok: false, conflicts: [] };
}

const gitIn = (args: string[], cwd?: string): string => execFileSync('git', args, { encoding: 'utf8', cwd });

/** Path of the worktree that has `branch` checked out, if any. */
export function worktreePath(branch: string, cwd?: string): string | undefined {
  const wt = gitIn(['worktree', 'list', '--porcelain'], cwd).split('\n\n').find((b) => b.includes(`branch refs/heads/${branch}`));
  return wt?.match(/^worktree (.+)$/m)?.[1];
}

/**
 * Fallback when the rebase fails (it replays every branch commit, so merge commits or add-then-revert pairs conflict where one merge does not):
 * `git merge <main HEAD> --no-edit` inside the branch's worktree. On conflicts the files are listed and the merge is aborted, leaving the branch untouched.
 */
export function mergeMainInWorktree(branch: string, cwd?: string): RefreshResult {
  const path = worktreePath(branch, cwd);
  if (!path) return { ok: false, conflicts: [] };
  const run = (a: string[]) => spawnSync('git', a, { cwd: path, encoding: 'utf8', env: { ...process.env, GIT_EDITOR: 'true' } });
  if (run(['merge', gitIn(['rev-parse', 'HEAD'], cwd).trim(), '--no-edit']).status === 0) return { ok: true };
  const conflicts = run(['diff', '--name-only', '--diff-filter=U']).stdout.split('\n').filter(Boolean);
  run(['merge', '--abort']);
  return { ok: false, conflicts };
}

/** `git rebase <main HEAD>` inside the branch's worktree; auto-resolves ideas/-only conflicts (bodies unioned), aborts and returns false on any other conflict or when the branch has no worktree. */
export function rebaseInWorktree(branch: string, cwd?: string): boolean {
  const path = worktreePath(branch, cwd);
  if (!path) return false;
  const r = spawnSync('git', ['rebase', gitIn(['rev-parse', 'HEAD'], cwd).trim()], { cwd: path, encoding: 'utf8' });
  if (r.status === 0) return true;
  const run = (a: string[]) => spawnSync('git', a, { cwd: path, encoding: 'utf8', env: { ...process.env, GIT_EDITOR: 'true' } });
  for (let i = 0; i < 50; i++) {
    const un = run(['diff', '--name-only', '--diff-filter=U']).stdout.split('\n').filter(Boolean);
    if (un.length !== 1 || un[0] !== OWED_LEDGER) break;
    const t = ledgerResolution((n) => {
      const o = run(['show', `:${String(n)}:${OWED_LEDGER}`]);
      return o.status === 0 ? o.stdout : undefined;
    });
    if (t === undefined) break;
    writeFileSync(resolve(path, OWED_LEDGER), t);
    run(['add', OWED_LEDGER]);
    if (run(['rebase', '--continue']).status === 0) return true;
  }
  const ok = resolveIdeasRebase({
    unmerged: () => run(['diff', '--name-only', '--diff-filter=U']).stdout.split('\n').filter(Boolean),
    stage: (n, f) => {
      const o = run(['show', `:${String(n)}:${f}`]);
      return o.status === 0 ? o.stdout : undefined;
    },
    write: (f, text) => {
      writeFileSync(resolve(path, f), text);
      run(['add', f]);
    },
    next: () => run(['rebase', '--continue']).status === 0,
    moved: (side, f) => {
      const ref = side === 2 ? 'HEAD' : 'REBASE_HEAD';
      const base = f.slice(f.lastIndexOf('/') + 1);
      const hit = run(['ls-tree', '-r', '--name-only', ref, '--', 'ideas/']).stdout.split('\n').find((p) => p !== f && p.slice(p.lastIndexOf('/') + 1) === base);
      if (!hit) return undefined;
      const o = run(['show', `${ref}:${hit}`]);
      return o.status === 0 ? { path: hit, text: o.stdout } : undefined;
    },
    remove: (f) => void run(['rm', '-f', '--', f]),
  });
  if (!ok) run(['rebase', '--abort']);
  return ok;
}

/** Resolved ledger text from index stages 1 (base), 2 (main), 3 (branch); undefined when a stage is missing or unparseable. */
export function ledgerResolution(stage: (n: number) => string | undefined): string | undefined {
  const [b, o, t] = [stage(1), stage(2), stage(3)];
  return b === undefined || o === undefined || t === undefined ? undefined : resolveLedgerConflict(b, o, t);
}

/** True when some process (a builder's gate/vitest) has its cwd inside `path`. Injectable runner for tests; lsof failure means not busy. */
export function worktreeBusy(path: string, run: () => string = () => spawnSync('lsof', ['-d', 'cwd', '-Fn'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).stdout ?? ''): boolean {
  return busyFromLsof(run(), path);
}

/** Removes the merged branch's worktree per cleanupPlan; returns the one outcome line. Never uses -D and never stashes. */
export function removeBranchWorktree(args: Args, common: string): string {
  const wt = git(['worktree', 'list', '--porcelain']).split('\n\n').find((b) => b.includes(`branch refs/heads/${args.branch}`));
  const path = wt?.match(/^worktree (.+)$/m)?.[1];
  const statusLines = path ? spawnSync('git', ['status', '--porcelain'], { cwd: path, encoding: 'utf8' }).stdout.split('\n').filter(Boolean) : [];
  const busy = path ? worktreeBusy(path) : false;
  const plan = cleanupPlan({ keepWorktree: args.keepWorktree, path, cwd: process.cwd(), statusLines, busy });
  if (plan.action === 'keep' || !path) return `kept ${path ?? args.branch} (${plan.reason})`;
  let archived = '';
  if (plan.archiveUntracked) {
    const dest = resolve(dirname(common), '.scratch', 'wt-archive', basename(path));
    const files = spawnSync('git', ['ls-files', '--others', '--exclude-standard', '-z'], { cwd: path, encoding: 'utf8' }).stdout.split('\0').filter(Boolean);
    let big = 0;
    for (const f of files) {
      if (statSync(resolve(path, f)).size > 5 * 1024 * 1024) big++;
      else {
        mkdirSync(dirname(resolve(dest, f)), { recursive: true });
        copyFileSync(resolve(path, f), resolve(dest, f));
      }
    }
    archived = `; archived ${String(files.length - big)} file(s) to ${dest}${big ? `, ${String(big)} over 5 MB not copied` : ''}`;
  }
  spawnSync('git', ['worktree', 'unlock', path]);
  const rm = spawnSync('git', ['worktree', 'remove', '--force', path], { encoding: 'utf8' });
  if (rm.status !== 0) return `kept ${path} (git worktree remove failed: ${rm.stderr.trim()})`;
  const br = spawnSync('git', ['branch', '-d', args.branch], { encoding: 'utf8' });
  return `removed ${path} (${plan.reason}${archived}); branch ${br.status === 0 ? 'deleted (merged)' : 'kept'}`;
}

/**
 * The persistent detached worktree `dir` that merge:queue re-runs baselines in (runOnParent): moved to `sha` by syncCleanTree
 * (checkout --detach --force + clean -fdx -e node_modules when it exists, a fresh `worktree add` only when missing or broken) instead of
 * adding and removing a 16k-file worktree per call. node_modules is symlinked to `root`'s. Safe without its own lock: merge:queue holds the merge lock.
 */
export function prepareParentTree(root: string, dir: string, sha: string, g?: TreeGit): 'reused' | 'added' {
  mkdirSync(dirname(dir), { recursive: true });
  const how = syncCleanTree(root, dir, sha, g);
  const nm = resolve(dir, 'node_modules');
  const present = ((): boolean => { try { lstatSync(nm); return true; } catch { return false; } })();
  if (!present && existsSync(resolve(root, 'node_modules'))) symlinkSync(resolve(root, 'node_modules'), nm);
  return how;
}
