/**
 * `pnpm test:clean-tree [--base <ref>]`: runs the repo tests related to a tools/ci or tests/repo diff inside a throw-away
 * `git worktree` of HEAD (under .scratch/, never /tmp), so a test cannot lean on untracked files, ignored files or other state of the
 * builder's own tree. Env: TZ=UTC, a temp HOME, TTE_PLATFORM=linux (run-ledger.ts reads it), mimicking the Linux PC gate.
 * The work must be committed first: the clean tree is HEAD. Only the temp worktree is removed afterwards.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { parseBase } from './changed-files';
import { usageExit } from './flag-arg';

const CLEAN_TREE_PATH = /^(tools\/ci|tests\/repo)\//;
const TEST_FILE = /^tests\/repo\/.*\.test\.ts$/;
const TESTABLE = /\.(ts|tsx|mts|js|mjs)$/;

/** True when the diff touches tools/ci or tests/repo (the risk rows that run repo tests). */
export const needsCleanTree = (changed: readonly string[]): boolean => changed.some((p) => CLEAN_TREE_PATH.test(p));

/** Vitest argv (after `vitest`): changed repo test files run directly, other changed sources go through `related`. */
export function vitestArgs(changed: readonly string[], exists: (p: string) => boolean = existsSync): string[] {
  const live = changed.filter((p) => TESTABLE.test(p) && exists(p));
  const direct = live.filter((p) => TEST_FILE.test(p));
  const other = live.filter((p) => !TEST_FILE.test(p));
  const head = ['run', '--project', 'repo', '--passWithNoTests'];
  return other.length ? [...head, 'related', ...other, ...direct] : [...head, ...direct];
}

/** The Linux-like environment: TZ=UTC, a temp HOME, TTE_PLATFORM=linux. */
export function cleanEnv(home: string, base: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  return { ...base, TZ: 'UTC', HOME: home, TTE_PLATFORM: 'linux' };
}

/** Adds a detached worktree of HEAD under `<root>/.scratch/clean-tree/`, runs `fn(dir, home)`, then force-removes that worktree only. */
export function withCleanWorktree<T>(root: string, fn: (dir: string, home: string) => T): T {
  const parent = join(root, '.scratch', 'clean-tree');
  mkdirSync(parent, { recursive: true });
  const holder = mkdtempSync(join(parent, 'run-'));
  const dir = join(holder, 'tree');
  const home = join(holder, 'home');
  mkdirSync(home);
  execFileSync('git', ['worktree', 'add', '--detach', dir, 'HEAD'], { cwd: root, stdio: 'pipe' });
  try {
    return fn(dir, home);
  } finally {
    try { execFileSync('git', ['worktree', 'remove', '--force', dir], { cwd: root, stdio: 'pipe' }); } catch { /* already gone */ }
    rmSync(holder, { recursive: true, force: true });
  }
}

const git = (a: string[]): string => execFileSync('git', a, { encoding: 'utf8' }).trim();

/** Paths changed against `base`, listed NUL-separated so non-ASCII and spaced names stay raw. */
export function changedPaths(base: string, cwd?: string): string[] {
  return execFileSync('git', ['diff', '-z', '--no-renames', '--name-only', base], { encoding: 'utf8', cwd }).split('\0').filter(Boolean);
}

export function main(argv: readonly string[] = process.argv.slice(2)): number {
  const bad = usageExit(argv, 'usage: test:clean-tree [--base <ref>]', [], ['--base']);
  if (bad) return bad;
  const base = parseBase(argv);
  const root = git(['rev-parse', '--show-toplevel']);
  if (git(['status', '--porcelain', '--untracked-files=no']) !== '') {
    console.log('test:clean-tree: uncommitted tracked changes; commit first (the clean tree is HEAD)');
    return 2;
  }
  const changed = changedPaths(base);
  if (!needsCleanTree(changed)) { console.log('test:clean-tree: no tools/ci or tests/repo change; skipped'); return 0; }
  const args = vitestArgs(changed, (p) => existsSync(join(root, p)));
  return withCleanWorktree(root, (dir, home) => {
    // The temp tree has no node_modules of its own; link the builder's (removed with the worktree).
    symlinkSync(join(root, 'node_modules'), join(dir, 'node_modules'));
    console.log(`test:clean-tree: vitest ${args.join(' ')} in a clean worktree (TZ=UTC, TTE_PLATFORM=linux)`);
    const r = spawnSync('corepack', ['pnpm', 'exec', 'vitest', ...args], { cwd: dir, stdio: 'inherit', env: cleanEnv(home) });
    return r.status ?? 1;
  });
}

if (process.argv[1]?.endsWith('clean-tree-test.ts')) process.exit(main());
