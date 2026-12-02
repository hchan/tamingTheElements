/**
 * `pnpm merge:batch [--fix] <branch...>`: rebase each held branch onto main in its own worktree, then run the
 * serial `merge:queue` for it. Conflict on rebase: `rebase --abort`, report CONFLICT, continue with the next branch.
 * Any other failure (no worktree, rebase error, merge:queue nonzero) stops the batch. Never pushes, forces or stashes.
 * merge-queue*.ts stay untouched; this only calls `pnpm merge:queue [--fix] <branch> "<subject>"`.
 */
import { spawnSync } from 'node:child_process';

export type BatchStatus = 'merged' | 'conflict' | 'failed';
export interface BatchRow { branch: string; status: BatchStatus; detail: string }
export type MergeFn = (branch: string, subject: string, fix: boolean) => number;

interface Run { code: number; out: string; err: string }
const git = (cwd: string, args: string[]): Run => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  return { code: r.status ?? 1, out: (r.stdout ?? '').trim(), err: (r.stderr ?? '').trim() };
};

/** Worktree path that has `branch` checked out, or undefined. */
export function findWorktree(repo: string, branch: string): string | undefined {
  const { out } = git(repo, ['worktree', 'list', '--porcelain']);
  let path: string | undefined;
  for (const line of out.split('\n')) {
    if (line.startsWith('worktree ')) path = line.slice('worktree '.length);
    else if (line === `branch refs/heads/${branch}`) return path;
  }
  return undefined;
}

/** Last commit subject of the branch, minus a leading "Merge ". */
export function mergeSubject(repo: string, branch: string): string {
  return git(repo, ['log', '-1', '--format=%s', branch]).out.replace(/^Merge /, '');
}

export function runBatch(repo: string, branches: readonly string[], fix: boolean, merge: MergeFn, base = 'main'): BatchRow[] {
  const rows: BatchRow[] = [];
  for (const branch of branches) {
    const wt = findWorktree(repo, branch);
    if (wt === undefined) {
      rows.push({ branch, status: 'failed', detail: 'no worktree has this branch checked out' });
      break;
    }
    const rb = git(wt, ['rebase', base]);
    if (rb.code !== 0) {
      const conflicted = git(wt, ['diff', '--name-only', '--diff-filter=U']).out !== '';
      git(wt, ['rebase', '--abort']);
      if (conflicted) {
        rows.push({ branch, status: 'conflict', detail: 'rebase conflict, aborted; resume the builder' });
        continue;
      }
      rows.push({ branch, status: 'failed', detail: `rebase failed: ${rb.err.split('\n').pop() ?? ''}` });
      break;
    }
    const code = merge(branch, mergeSubject(repo, branch), fix);
    if (code !== 0) {
      rows.push({ branch, status: 'failed', detail: `merge:queue exit ${code}` });
      break;
    }
    rows.push({ branch, status: 'merged', detail: '' });
  }
  return rows;
}

const queueMerge: MergeFn = (branch, subject, fix) =>
  spawnSync('corepack', ['pnpm', 'merge:queue', ...(fix ? ['--fix'] : []), branch, subject], { stdio: 'inherit' }).status ?? 1;

function main(): number {
  const args = process.argv.slice(2);
  const fix = args.includes('--fix');
  const branches = args.filter((a) => a !== '--fix');
  if (branches.length === 0) {
    console.error('usage: pnpm merge:batch [--fix] <branch...>');
    return 2;
  }
  const rows = runBatch(process.cwd(), branches, fix, queueMerge);
  for (const r of rows) console.log(`${r.status.toUpperCase().padEnd(9)} ${r.branch}${r.detail === '' ? '' : ` (${r.detail})`}`);
  return rows.length < branches.length || rows.some((r) => r.status === 'failed') ? 1 : 0;
}

if (process.argv[1]?.endsWith('merge-batch.ts')) process.exit(main());
