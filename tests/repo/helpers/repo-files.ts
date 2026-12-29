import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Files under `path` that git tracks, or that are untracked but not ignored. Gitignored leftovers (out/, .DS_Store,
 * __pycache__, ...) are never listed, so a guard built on this gives the same verdict in a used worktree as in a fresh one.
 */
export const repoFiles = (root: string, path: string): string[] =>
  execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', path], {
    cwd: root,
    encoding: 'utf8',
    timeout: 60_000,
    maxBuffer: 32 * 1024 * 1024,
  })
    .split('\0')
    .filter((f) => f !== '' && existsSync(join(root, f)));

/** True when `path` (file or directory) is on disk and is, or holds, a file that is not an ignored leftover. */
export const existsInRepo = (root: string, path: string): boolean => existsSync(join(root, path)) && repoFiles(root, path).length > 0;

/** Names of the direct children of `dir` that exist in the repo (see `existsInRepo`), sorted. */
export const repoEntries = (root: string, dir: string): string[] =>
  [...new Set(repoFiles(root, dir).map((f) => f.slice(dir.length + 1).split('/')[0] ?? ''))].sort();
