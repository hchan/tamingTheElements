/**
 * Rolled-back merge detector. When merge:queue rolls back a merge on local main (main's reflog: a `merge <branch>: Merge made by ...`
 * entry, later `reset: moving to <sha>`), a builder that ran `git merge main` in that window keeps the dropped merge. This finds
 * merge commits that main's reflog made, that current main no longer contains, and that a branch still does.
 * Pure functions plus a git-runner seam; mq-add-guard.ts exits MQ_ADD_ROLLED_BACK_MERGE (80) on a hit. MQ_ADD_ALLOW_ROLLED_BACK=1 overrides.
 */
import { execFileSync } from 'node:child_process';

export interface ReflogEntry { sha: string; message: string }
export interface RolledBackMerge { sha: string; subject: string }
export type GitRunner = (...args: string[]) => string;

/** Parse `git reflog show --format=%H%x09%gs` output. */
export function parseReflog(text: string): ReflogEntry[] {
  return text.split('\n').filter(Boolean).map((l) => { const [sha = '', ...m] = l.split('\t'); return { sha, message: m.join('\t') }; });
}

/** Reflog entries that created a real merge commit (not a fast-forward, reset or commit). */
export function mergeMadeShas(entries: ReflogEntry[]): string[] {
  return [...new Set(entries.filter((e) => /^merge .*Merge made by/.test(e.message)).map((e) => e.sha))];
}

export function defaultGit(repo: string): GitRunner {
  return (...a) => execFileSync('git', a, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60_000 });
}

/**
 * Merges made on main (per its reflog) that are not on main now but are contained in `branch`.
 * A merge that is in `branch` and not in main is exactly a member of `main..branch`, so one `rev-list` replaces the
 * per-merge cat-file and two merge-base calls (thousands of reflog entries took ~190 s); git calls stay constant.
 */
export function rolledBackMergesIn(git: GitRunner, branch: string): RolledBackMerge[] {
  let entries: ReflogEntry[];
  try { entries = parseReflog(git('reflog', 'show', '--format=%H%x09%gs', 'refs/heads/main', '--')); } catch { return []; }
  const merges = mergeMadeShas(entries);
  if (merges.length === 0) return [];
  let own: Set<string>;
  try { own = new Set(git('rev-list', `main..${branch}`, '--').split('\n').filter(Boolean)); } catch { return []; }
  return merges.filter((sha) => own.has(sha)).map((sha) => ({ sha, subject: git('log', '-1', '--format=%s', sha, '--').trim() }));
}

export function rolledBackMessage(branch: string, hits: RolledBackMerge[]): string {
  return `mq-add: REFUSED ${branch}: carries merge(s) that merge:queue rolled back on main:\n${hits.map((h) => `  ${h.sha.slice(0, 9)} ${h.subject}`).join('\n')}\nRebuild the branch from main, or \`git checkout main -- <files>\` for the files that merge touched and commit (MQ_ADD_ALLOW_ROLLED_BACK=1 overrides).`;
}

/** Refusal text for `branch` in `repo`, or undefined. */
export function rolledBackRefusal(repo: string, branch: string, env: NodeJS.ProcessEnv = process.env, git: GitRunner = defaultGit(repo)): string | undefined {
  if (env.MQ_ADD_ALLOW_ROLLED_BACK === '1') return undefined;
  const hits = rolledBackMergesIn(git, branch);
  return hits.length > 0 ? rolledBackMessage(branch, hits) : undefined;
}
