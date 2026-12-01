/**
 * Dirty-tree guard of the PC gate path (idea gate-fast-dirty-tree-warn): the PC tests a commit sha, so uncommitted edits under
 * the watched folders would be silently ignored. Pure helpers; `realPcDeps` feeds them from git.
 */
import { spawnSync } from 'node:child_process';

export const EXIT_GATE_DIRTY_TREE = 90;
const WATCHED = ['src/', 'tools/', 'tests/', 'docs/', '.claude/'] as const;

/** Paths from `git status --porcelain` lines that the PC would not test: tracked edits or untracked files under a watched folder (.scratch/ and the rest are ignored). */
export function dirtyWatched(porcelain: readonly string[]): string[] {
  const out: string[] = [];
  for (const line of porcelain) {
    const path = line.slice(3).replace(/^.* -> /, '').replace(/^"|"$/g, '');
    if (WATCHED.some((w) => path.startsWith(w))) out.push(path);
  }
  return out;
}

export const dirtyTreeLine = (sha: string): string =>
  `gate:fast: commit first — the PC tests HEAD ${sha.slice(0, 7)}, uncommitted changes would be ignored`;

export const sameAsMainLine = (sha: string): string =>
  `gate:fast: WARNING HEAD ${sha.slice(0, 7)} equals main but this branch is not main; the PC tests main, not your change (commit first)`;

/** Reads the facts from git in `repo` (best effort: unreadable git means clean and not-main-equal). */
export function readTreeFacts(repo: string): { dirty: string[]; sameAsMain: boolean } {
  const git = (args: string[]): string => spawnSync('git', args, { cwd: repo, encoding: 'utf8' }).stdout.trim();
  const dirty = dirtyWatched(spawnSync('git', ['status', '--porcelain'], { cwd: repo, encoding: 'utf8' }).stdout.split('\n').filter(Boolean));
  const branch = git(['branch', '--show-current']);
  const head = git(['rev-parse', 'HEAD']);
  return { dirty, sameAsMain: branch !== 'main' && head !== '' && head === git(['rev-parse', 'main']) };
}
