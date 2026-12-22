/**
 * `pnpm test:clean-tree [--base <ref>]`: runs the repo tests related to a tools/ci or tests/repo diff inside a persistent
 * detached `git worktree` of HEAD, moved to HEAD per run (checkout + clean, not a fresh checkout of every file) (under .scratch/, never /tmp), so a test cannot lean on untracked files, ignored files or other state of the
 * builder's own tree. Env: TZ=UTC, a temp HOME, TTE_PLATFORM=linux (run-ledger.ts reads it), mimicking the Linux PC gate.
 * The work must be committed first: the clean tree is HEAD. The worktree is kept for the next run.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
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

/** Git calls the clean-tree step makes; injectable so tests can check which ones run. Each throws on failure. */
export interface TreeGit {
  /** True when `dir` is a live worktree of `root` (exists, git can resolve it, and its toplevel is `dir`). */
  valid: (root: string, dir: string) => boolean;
  run: (cwd: string, args: string[]) => void;
}

const realTreeGit: TreeGit = {
  valid: (root, dir) => {
    if (!existsSync(dir)) return false;
    try {
      const top = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: dir, encoding: 'utf8', stdio: 'pipe' }).trim();
      return realpathSync(top) === realpathSync(dir) && execFileSync('git', ['worktree', 'list', '--porcelain'], { cwd: root, encoding: 'utf8', stdio: 'pipe' }).includes(`worktree ${top}\n`);
    } catch { return false; }
  },
  run: (cwd, args) => { execFileSync('git', args, { cwd, stdio: 'pipe' }); },
};

/**
 * Puts the persistent detached worktree `dir` on HEAD of `root`. An existing valid worktree is moved with `checkout --detach --force`
 * plus `clean -fdx -e node_modules` (only changed files are written, nothing untracked or ignored survives, so the tree is exactly
 * the committed HEAD); a missing or broken one is removed and added fresh.
 */
export function syncCleanTree(root: string, dir: string, sha: string, g: TreeGit = realTreeGit): 'reused' | 'added' {
  if (g.valid(root, dir)) {
    try {
      g.run(dir, ['checkout', '--detach', '--force', sha]);
      g.run(dir, ['clean', '-fdx', '-e', 'node_modules']);
      return 'reused';
    } catch { /* broken: fall through to a fresh add */ }
  }
  try { g.run(root, ['worktree', 'remove', '--force', dir]); } catch { /* not registered */ }
  rmSync(dir, { recursive: true, force: true });
  g.run(root, ['worktree', 'prune']);
  g.run(root, ['worktree', 'add', '--detach', dir, sha]);
  return 'added';
}

/** Runs `fn(dir, home)` in the persistent detached worktree of HEAD under `<root>/.scratch/clean-tree/` (kept between runs, see syncCleanTree); `home` is wiped each run. */
export function withCleanWorktree<T>(root: string, fn: (dir: string, home: string) => T, g?: TreeGit): T {
  const parent = join(root, '.scratch', 'clean-tree');
  mkdirSync(parent, { recursive: true });
  const dir = join(parent, 'tree');
  const home = join(parent, 'home');
  rmSync(home, { recursive: true, force: true });
  mkdirSync(home);
  const sha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  syncCleanTree(root, dir, sha, g);
  return fn(dir, home);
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
    // The tree has no node_modules of its own; link the builder's (kept across runs: clean excludes it).
    const nm = join(dir, 'node_modules');
    try { lstatSync(nm); } catch { symlinkSync(join(root, 'node_modules'), nm); }
    console.log(`test:clean-tree: vitest ${args.join(' ')} in a clean worktree (TZ=UTC, TTE_PLATFORM=linux)`);
    const r = spawnSync('corepack', ['pnpm', 'exec', 'vitest', ...args], { cwd: dir, stdio: 'inherit', env: cleanEnv(home) });
    return r.status ?? 1;
  });
}

if (process.argv[1]?.endsWith('clean-tree-test.ts')) process.exit(main());
