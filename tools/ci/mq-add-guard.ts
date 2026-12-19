/**
 * Guard and row printer for `mq-add.sh` (run through `corepack pnpm exec tsx`, never bare `tsx`).
 *   tsx mq-add-guard.ts guard <branch> <repoDir>   exit 0 clean, 75 stray base commits, 1 on any other failure
 *   tsx mq-add-guard.ts row <branch>               after the append: prints "row L of D, oldest Xm"
 * A stray commit is one in `main..branch` (merges excluded) that is neither a `wip-marker` nor tagged with the same
 * `(<slug>)` as the branch tip: a worktree cut from a stale base carries other work. `MQ_ADD_ALLOW_STRAY=1` skips the check.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mqDir } from './mq-dir';

export interface Commit { sha: string; subject: string }

/** The trailing `(slug)` tag of a subject, if any. */
export function slugTag(subject: string): string | undefined {
  return /\(([^()\s]+)\)\s*$/.exec(subject)?.[1];
}

/** Commits (newest first, tip first) that are not the branch's own work. */
export function strayCommits(commits: Commit[]): Commit[] {
  const tip = commits[0];
  if (!tip) return [];
  const tag = slugTag(tip.subject);
  return commits.slice(1).filter((c) => c.subject !== 'wip-marker' && !(tag !== undefined && slugTag(c.subject) === tag));
}

export function strayMessage(branch: string, stray: Commit[]): string {
  const list = stray.map((c) => `  ${c.sha.slice(0, 9)} ${c.subject}`).join('\n');
  return `mq-add: REFUSED ${branch}: ${stray.length} commit(s) not in main and not this branch's own work (stray base commits):\n${list}\nRebase the branch onto main or set MQ_ADD_ALLOW_STRAY=1 if they are intended.`;
}

/** Minutes between two epoch-second values, floored, never negative. */
export function ageMinutes(nowSec: number, thenSec: number): number {
  return Math.max(0, Math.floor((nowSec - thenSec) / 60));
}

/** "row L of D, oldest Xm": L is the 1-based line of the appended (last) row, D the number of rows, X the oldest row's age. */
export function rowText(queueText: string, oldestMin: number): string {
  const lines = queueText.split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  return `row ${lines.length} of ${lines.filter((l) => l !== '').length}, oldest ${oldestMin}m`;
}

/** Oldest add time (epoch s) among the branches currently queued, from `<epoch><TAB><branch>` sidecar lines; nowSec when unknown. */
export function oldestAdded(queueText: string, added: string, nowSec: number): number {
  const queued = new Set(queueText.split('\n').filter(Boolean).map((l) => l.split('\t')[0] ?? ''));
  const latest = new Map<string, number>();
  for (const l of added.split('\n')) {
    const [e, b] = l.split('\t');
    if (b && queued.has(b) && Number.isFinite(Number(e))) latest.set(b, Number(e));
  }
  let oldest = nowSec;
  for (const b of queued) oldest = Math.min(oldest, latest.get(b) ?? nowSec);
  return oldest;
}

function git(cwd: string, ...a: string[]): string {
  return execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60_000 });
}

if (process.argv[1]?.endsWith('mq-add-guard.ts')) {
  const [mode, branch, repo] = process.argv.slice(2);
  try {
    if (mode === 'guard' && branch && repo) {
      if (process.env.MQ_ADD_ALLOW_STRAY === '1') process.exit(0);
      const out = git(repo, 'log', '--no-merges', '--format=%H%x09%s', `main..${branch}`, '--');
      const commits = out.split('\n').filter(Boolean).map((l) => { const [sha = '', ...s] = l.split('\t'); return { sha, subject: s.join('\t') }; });
      const stray = strayCommits(commits);
      if (stray.length > 0) { console.error(strayMessage(branch, stray)); process.exit(75); }
    } else if (mode === 'row' && branch) {
      const dir = mqDir();
      const queueFile = process.env.MQ_QUEUE_FILE || join(dir, 'mq.queue');
      const queue = readFileSync(queueFile, 'utf8');
      const addedFile = join(dir, 'mq.added');
      const now = Math.floor(Date.now() / 1000);
      const oldest = oldestAdded(queue, existsSync(addedFile) ? readFileSync(addedFile, 'utf8') : '', now);
      appendFileSync(addedFile, `${now}\t${branch}\n`);
      console.log(rowText(queue, ageMinutes(now, oldest)));
    } else {
      console.error('usage: mq-add-guard.ts guard <branch> <repoDir> | row <branch>');
      process.exit(64);
    }
  } catch (e) {
    console.error(`mq-add-guard: ${mode} failed: ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  }
}
