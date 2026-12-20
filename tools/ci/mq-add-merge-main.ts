/**
 * mq-add.sh step: when the branch is behind main, run `git merge main` in the branch's own worktree before queueing
 * (the runner would otherwise fail a stale branch with rc=20 and cost a human round trip).
 * `tsx tools/ci/mq-add-merge-main.ts <branch> [repo]`: exit 0 (queue as before) or MQ_ADD_NOT_QUEUED_RC (4, nothing queued).
 * Never touches the main checkout: a branch checked out there (or in no worktree) is left to the stale-base check.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { baseShas, strayCommits, type Commit } from './mq-add-guard';

export const TIERS_FILE = 'tools/ci/test-tiers.json';

/** Three-way merge of test-tiers.json: keeps both sides' `files` entries (ours order first, then theirs-only), honours deletions; undefined when a side is not JSON or both sides changed something besides `files`. */
export function mergeTiers(baseText: string, oursText: string, theirsText: string): string | undefined {
  try {
    const base = JSON.parse(baseText) as Record<string, unknown>;
    const ours = JSON.parse(oursText) as Record<string, unknown>;
    const theirs = JSON.parse(theirsText) as Record<string, unknown>;
    const rest = (o: Record<string, unknown>): string => JSON.stringify({ ...o, files: undefined });
    const oursSame = rest(ours) === rest(base);
    if (!oursSame && rest(theirs) !== rest(base) && rest(theirs) !== rest(ours)) return undefined;
    const top = oursSame ? theirs : ours;
    const bf = (base.files ?? {}) as Record<string, string>;
    const of = (ours.files ?? {}) as Record<string, string>;
    const tf = (theirs.files ?? {}) as Record<string, string>;
    const files: Record<string, string> = {};
    for (const k of [...Object.keys(of), ...Object.keys(tf)]) {
      if (k in files) continue;
      if (k in bf && (!(k in of) || !(k in tf))) continue; // deleted by one side
      files[k] = k in of && of[k] !== bf[k] ? (of[k] as string) : k in tf ? (tf[k] as string) : (of[k] as string);
    }
    const out = JSON.stringify({ ...top, files }, null, 2) + '\n';
    JSON.parse(out);
    return out;
  } catch { return undefined; }
}

export const MQ_ADD_NOT_QUEUED_RC = 4;

export interface MergeMainDeps {
  /** Optional: the branch's non-merge commits beyond main, newest first (to spot stray commits main dropped). */
  branchCommits?(branch: string): Commit[];
  /** Optional: shas present at the branch's creation (stray candidates); undefined = unknown, every commit is a candidate. */
  baseOf?(branch: string): ReadonlySet<string> | undefined;
  /** Optional: resets the worktree to main and cherry-picks `own` (oldest first); false (state restored) on a conflict. */
  rebuild?(worktree: string, own: string[]): boolean;
  /** Commits on main that the branch does not have. */
  behind(branch: string): number;
  /** Worktree path of the branch, or undefined when it has none or only the main checkout holds it. */
  worktreeOf(branch: string): string | undefined;
  /** Uncommitted (tracked or untracked) paths in the worktree. */
  dirtyFiles(worktree: string): string[];
  /** Runs `git merge main` in the worktree; true on a clean merge. */
  merge(worktree: string): boolean;
  conflictFiles(worktree: string): string[];
  abort(worktree: string): void;
  /** Optional: resolves a conflict that is only in test-tiers.json (keep both sides) and completes the merge; true when done. */
  resolveTiers?(worktree: string): boolean;
  /** Optional: runs `e2e:durations --sync-src --write` after a merge and commits when it changed anything. */
  syncDurations?(worktree: string): void;
}

export interface MergeMainResult { rc: number; message?: string }

/** Stray base commits (e.g. a commit main dropped when the queue reverted a merge): rebuild the branch from main plus its own commits. */
function rebuildStray(branch: string, wt: string, d: MergeMainDeps): MergeMainResult | undefined {
  if (!d.branchCommits || !d.rebuild || process.env.MQ_ADD_ALLOW_STRAY === '1') return undefined;
  const commits = d.branchCommits(branch);
  const stray = strayCommits(commits, d.baseOf?.(branch));
  if (stray.length === 0) return undefined;
  const dropped = new Set(stray.map((c) => c.sha));
  const own = commits.filter((c) => !dropped.has(c.sha)).map((c) => c.sha).reverse();
  const list = stray.map((c) => `${c.sha.slice(0, 9)} ${c.subject}`).join('; ');
  if (!d.rebuild(wt, own)) return { rc: MQ_ADD_NOT_QUEUED_RC, message: `mq-add: NOT queued (stray base commits and the rebuild onto main conflicted: ${list})` };
  return { rc: 0, message: `mq-add: rebuilt ${branch} on main with ${String(own.length)} own commit(s), dropped stray: ${list}` };
}

/** Thrown by dirtyFiles when `git status` cannot run in the worktree (pruned or removed directory). */
export class WorktreeMissingError extends Error {}

export function mergeMainIfBehind(branch: string, d: MergeMainDeps): MergeMainResult {
  try {
    return mergeMainInner(branch, d);
  } catch (e) {
    if (!(e instanceof WorktreeMissingError)) throw e;
    return { rc: MQ_ADD_NOT_QUEUED_RC, message: `mq-add: NOT queued (worktree for ${branch} missing; run \`git worktree add <path> ${branch}\`)` };
  }
}

function mergeMainInner(branch: string, d: MergeMainDeps): MergeMainResult {
  const wt0 = d.worktreeOf(branch);
  if (wt0 && d.dirtyFiles(wt0).length === 0) {
    const rb = rebuildStray(branch, wt0, d);
    if (rb) { if (rb.rc !== 0) return rb; console.log(rb.message); }
  }
  const n = d.behind(branch);
  if (n <= 0) return { rc: 0 };
  const wt = d.worktreeOf(branch);
  if (!wt) return { rc: 0 };
  const dirty = d.dirtyFiles(wt);
  if (dirty.length > 0) {
    return { rc: MQ_ADD_NOT_QUEUED_RC, message: `mq-add: NOT queued (stale, uncommitted changes in: ${dirty.join(', ')})` };
  }
  const merged = d.merge(wt);
  const files = merged ? [] : d.conflictFiles(wt);
  const tiersOnly = !merged && files.length === 1 && files[0] === TIERS_FILE && d.resolveTiers?.(wt) === true;
  if (merged || tiersOnly) {
    d.syncDurations?.(wt);
    return { rc: 0, message: `mq-add: merged main into ${branch} (${String(n)} commits behind${tiersOnly ? `, auto-resolved ${TIERS_FILE}` : ''})` };
  }
  d.abort(wt);
  return { rc: MQ_ADD_NOT_QUEUED_RC, message: `mq-add: NOT queued (stale, conflicts in: ${files.join(', ')})` };
}

type GitRun = (cwd: string, ...args: string[]) => { stdout?: string | null; status: number | null };
const run = (cwd: string, ...args: string[]) => spawnSync('git', args, { cwd, encoding: 'utf8', timeout: 120_000 });
const lines = (s: string): string[] => s.split('\n').map((l) => l.trim()).filter(Boolean);

export function gitDeps(repo: string, runner: GitRun = run): MergeMainDeps {
  const status = (w: string): string[] => {
    const r = runner(w, 'status', '--porcelain');
    if (r.status !== 0 || typeof r.stdout !== 'string') throw new WorktreeMissingError(w);
    return r.stdout.split('\n').filter(Boolean).map((l) => l.slice(3));
  };
  return {
    behind: (b) => Number(runner(repo, 'rev-list', '--count', `${b}..main`, '--').stdout?.trim()) || 0,
    worktreeOf: (b) => {
      const blocks = (runner(repo, 'worktree', 'list', '--porcelain').stdout ?? '').split('\n\n').filter(Boolean);
      // First block is the main checkout; never merge there.
      for (const blk of blocks.slice(1)) {
        const path = /^worktree (.+)$/m.exec(blk)?.[1];
        if (path && new RegExp(`^branch refs/heads/${b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'm').test(blk)) return path;
      }
      return undefined;
    },
    branchCommits: (b) => lines(run(repo, 'log', '--no-merges', '--format=%H%x09%s', `main..${b}`, '--').stdout).map((l) => { const [sha = '', ...r] = l.split('\t'); return { sha, subject: r.join('\t') }; }),
    baseOf: (b) => baseShas(b, repo),
    rebuild: (w, own) => {
      const orig = run(w, 'rev-parse', 'HEAD').stdout.trim();
      run(w, 'reset', '-q', '--hard', 'main');
      for (const sha of own) {
        if (run(w, '-c', 'commit.gpgsign=false', 'cherry-pick', sha).status !== 0) {
          run(w, 'cherry-pick', '--abort');
          run(w, 'reset', '-q', '--hard', orig);
          return false;
        }
      }
      return true;
    },
    dirtyFiles: status,
    merge: (w) => run(w, 'merge', 'main', '--no-edit').status === 0,
    conflictFiles: (w) => lines(run(w, 'diff', '--name-only', '--diff-filter=U').stdout),
    abort: (w) => { run(w, 'merge', '--abort'); },
    resolveTiers: (w) => {
      const stage = (n: number): string => run(w, 'show', `:${String(n)}:${TIERS_FILE}`).stdout;
      const out = mergeTiers(stage(1), stage(2), stage(3));
      if (out === undefined) return false;
      writeFileSync(join(w, TIERS_FILE), out);
      run(w, 'add', TIERS_FILE);
      return run(w, '-c', 'commit.gpgsign=false', 'commit', '--no-edit').status === 0;
    },
    syncDurations: (w) => {
      if (!existsSync(join(w, 'tools/ci/e2e-durations.ts')) || !existsSync(join(w, 'node_modules'))) return;
      spawnSync('corepack', ['pnpm', '-s', 'e2e:durations', '--', '--sync-src', '--write'], { cwd: w, encoding: 'utf8', timeout: 120_000 });
      if (run(w, 'status', '--porcelain', '--', 'tools/ci/e2e-durations.json').stdout.trim() === '') return;
      run(w, 'add', 'tools/ci/e2e-durations.json');
      run(w, '-c', 'commit.gpgsign=false', 'commit', '-q', '-m', 'Sync e2e-durations srcTests after merging main (mq-add)');
    },
  };
}

if (process.argv[1]?.endsWith('mq-add-merge-main.ts')) {
  const branch = process.argv[2];
  if (!branch) { console.error('usage: mq-add-merge-main.ts <branch> [repo]'); process.exit(64); }
  const r = mergeMainIfBehind(branch, gitDeps(process.argv[3] ?? process.cwd()));
  if (r.message) (r.rc === 0 ? console.log : console.error)(r.message);
  process.exit(r.rc);
}
