import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ledgerResolution, rebaseInWorktree, removeBranchWorktree, worktreeBusy, worktreePath } from '../../tools/ci/merge-queue-worktree';
import { resolveDurationsInWorktree } from '../../tools/ci/merge-queue-durations';
import { branchWorktree } from '../../tools/ci/mq-add';
import { gitHealDeps } from '../../tools/ci/mq-auto-merge-main';
import { OWED_LEDGER } from '../../tools/ci/merge-queue-pure';
import type { Args } from '../../tools/ci/merge-queue-args';

// The helpers run git in process.cwd(), so the tests chdir into a throwaway repo under the gitignored .scratch/ (never os.tmpdir).
const SCRATCH = resolve('.scratch');
mkdirSync(SCRATCH, { recursive: true });
const ROOT = mkdtempSync(join(SCRATCH, 'mq-worktree-test-'));
const MAIN = join(ROOT, 'main');
const ORIG_CWD = process.cwd();
// The helpers spawn git with process.env, so the identity and config isolation must live in process.env too (the PC has no global git identity, the Mac does: pc-red 2026-12-17). useConfigOnly makes a missing identity fail on every host.
const GIT_TEST_ENV: Record<string, string> = {
  GIT_AUTHOR_NAME: 't',
  GIT_AUTHOR_EMAIL: 't@example.invalid',
  GIT_COMMITTER_NAME: 't',
  GIT_COMMITTER_EMAIL: 't@example.invalid',
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_SYSTEM: '/dev/null',
  GIT_CONFIG_COUNT: '1',
  GIT_CONFIG_KEY_0: 'user.useConfigOnly',
  GIT_CONFIG_VALUE_0: 'true',
};
const SAVED_ENV: Record<string, string | undefined> = Object.fromEntries(Object.keys(GIT_TEST_ENV).map((k) => [k, process.env[k]]));
const ENV = { ...process.env, ...GIT_TEST_ENV };
const git = (cwd: string, ...a: string[]): string => execFileSync('git', a, { cwd, encoding: 'utf8', env: ENV, timeout: 30_000 });
const put = (cwd: string, f: string, text: string): void => {
  mkdirSync(join(cwd, f, '..'), { recursive: true });
  writeFileSync(join(cwd, f), text);
};
const commit = (cwd: string, msg: string): void => {
  git(cwd, 'add', '-A');
  git(cwd, 'commit', '-q', '-m', msg);
};
const ledger = (specs: string[]): string =>
  JSON.stringify({ entries: specs.map((spec) => ({ spec, reason: 'r', addedBy: 'x', added: '2026-12-17', status: 'owed' })) }, null, 2) + '\n';
const specsOf = (text: string): string[] => (JSON.parse(text) as { entries: { spec: string }[] }).entries.map((e) => e.spec);
const args = (branch: string, keepWorktree = false): Args => ({ branch, subject: 's', cleanup: true, keepWorktree, timeoutSec: 1, fix: false, allowStale: false });
let n = 0;
/** Worktree on a new branch forked from the current main HEAD. */
function fork(): { branch: string; path: string } {
  const branch = `b${String(++n)}`;
  const path = join(ROOT, `wt-${branch}`);
  git(MAIN, 'worktree', 'add', '-q', '-b', branch, path);
  return { branch, path };
}

beforeAll(() => {
  Object.assign(process.env, GIT_TEST_ENV);
  mkdirSync(MAIN);
  git(MAIN, 'init', '-q', '-b', 'main');
  put(MAIN, 'a.txt', 'base\n');
  put(MAIN, OWED_LEDGER, ledger(['a']));
  commit(MAIN, 'base');
  process.chdir(MAIN);
});
afterAll(() => {
  process.chdir(ORIG_CWD);
  for (const [k, v] of Object.entries(SAVED_ENV)) {
    if (v === undefined) Reflect.deleteProperty(process.env, k);
    else process.env[k] = v;
  }
  rmSync(ROOT, { recursive: true, force: true });
});

describe('ledgerResolution', () => {
  it('merges the three stages, main first then the branch additions', () => {
    const stages = [ledger(['a']), ledger(['a', 'b']), ledger(['a', 'c'])];
    const out = ledgerResolution((i) => stages[i - 1]);
    expect(out && specsOf(out)).toEqual(['a', 'b', 'c']);
  });
  it('is undefined when any stage is missing', () => {
    for (const miss of [1, 2, 3]) expect(ledgerResolution((i) => (i === miss ? undefined : ledger(['a'])))).toBeUndefined();
  });
});

describe('worktreeBusy', () => {
  it('is true for cwd equal to or inside the path', () => {
    expect(worktreeBusy('/x/wt', () => 'p1\nn/x/wt\n')).toBe(true);
    expect(worktreeBusy('/x/wt/', () => 'n/x/wt/sub\n')).toBe(true);
  });
  it('is false for a sibling with the same prefix or empty output', () => {
    expect(worktreeBusy('/x/wt', () => 'n/x/wt-other\n')).toBe(false);
    expect(worktreeBusy('/x/wt', () => '')).toBe(false);
  });
});

describe('rebaseInWorktree', () => {
  it('returns false for a branch with no worktree', () => {
    expect(rebaseInWorktree('no-such-branch')).toBe(false);
  });
  it('rebases a stale branch onto main HEAD without conflict', () => {
    const { branch, path } = fork();
    put(path, `only-${branch}.txt`, 'x\n');
    commit(path, 'branch work');
    put(MAIN, `main-${branch}.txt`, 'y\n');
    commit(MAIN, 'main moves');
    expect(rebaseInWorktree(branch)).toBe(true);
    expect(existsSync(join(path, `main-${branch}.txt`))).toBe(true);
    expect(git(path, 'log', '--format=%s', '-2').trim().split('\n')).toEqual(['branch work', 'main moves']);
  });
  it('aborts and returns false on a conflict outside the ledger and ideas', () => {
    const { branch, path } = fork();
    put(path, 'a.txt', 'branch\n');
    commit(path, 'branch edit');
    put(MAIN, 'a.txt', 'main\n');
    commit(MAIN, 'main edit');
    expect(rebaseInWorktree(branch)).toBe(false);
    expect(git(path, 'status', '--porcelain').trim()).toBe('');
    expect(existsSync(join(git(path, 'rev-parse', '--absolute-git-dir').trim(), 'rebase-merge'))).toBe(false);
    expect(readFileSync(join(path, 'a.txt'), 'utf8')).toBe('branch\n');
  });
  it('auto-resolves a conflict limited to the owed-reruns ledger', () => {
    const { branch, path } = fork();
    const base = specsOf(readFileSync(join(MAIN, OWED_LEDGER), 'utf8'));
    put(path, OWED_LEDGER, ledger([...base, `c-${branch}`]));
    commit(path, 'branch ledger');
    put(MAIN, OWED_LEDGER, ledger([...base, `m-${branch}`]));
    commit(MAIN, 'main ledger');
    expect(rebaseInWorktree(branch)).toBe(true);
    expect(specsOf(readFileSync(join(path, OWED_LEDGER), 'utf8'))).toEqual([...base, `m-${branch}`, `c-${branch}`]);
  });
});

describe('removeBranchWorktree', () => {
  const common = join(MAIN, '.git');
  it('keeps a branch without a worktree', () => {
    expect(removeBranchWorktree(args('ghost'), common)).toBe('kept ghost (branch has no worktree)');
  });
  it('keeps the worktree under --keep-worktree', () => {
    const { branch, path } = fork();
    expect(removeBranchWorktree(args(branch, true), common)).toBe(`kept ${path} (--keep-worktree)`);
    expect(existsSync(path)).toBe(true);
  });
  it('keeps a worktree with tracked edits', () => {
    const { branch, path } = fork();
    writeFileSync(join(path, 'a.txt'), 'dirty\n');
    expect(removeBranchWorktree(args(branch), common)).toBe(`kept ${path} (1 tracked edit(s) in the worktree)`);
    expect(existsSync(path)).toBe(true);
  });
  it('removes a clean merged worktree and deletes its branch', () => {
    const { branch, path } = fork();
    expect(removeBranchWorktree(args(branch), common)).toBe(`removed ${path} (merged and clean); branch deleted (merged)`);
    expect(existsSync(path)).toBe(false);
    expect(git(MAIN, 'branch', '--list', branch).trim()).toBe('');
  });
  it('archives untracked files under <repo>/.scratch/wt-archive before removing', () => {
    const { branch, path } = fork();
    put(path, 'note.txt', 'keep me\n');
    const out = removeBranchWorktree(args(branch), common);
    expect(out).toContain('merged; untracked files archived; archived 1 file(s)');
    expect(readFileSync(join(MAIN, '.scratch', 'wt-archive', `wt-${branch}`, 'note.txt'), 'utf8')).toBe('keep me\n');
    expect(existsSync(path)).toBe(false);
  });
});

// A branch name is a prefix of another ("fix" and "fix-2"): only a whole `branch refs/heads/<name>` line is that branch's worktree.
describe('a branch whose name starts the name of another branch with a worktree', () => {
  let other = '';
  beforeAll(() => {
    git(MAIN, 'branch', 'pre');
    other = join(ROOT, 'wt-pre-2');
    git(MAIN, 'worktree', 'add', '-q', '-b', 'pre-2', other);
  });
  it('has no worktree of its own for any lookup', () => {
    expect(worktreePath('pre')).toBeUndefined();
    expect(branchWorktree('pre')).toBeUndefined();
    expect(gitHealDeps.worktreeOf('pre')).toBeUndefined();
    expect(worktreePath('pre-2')).toBe(other);
    expect(branchWorktree('pre-2')).toBe(other);
    expect(gitHealDeps.worktreeOf('pre-2')).toBe(other);
  });
  it('does not merge main into the other branch to resolve durations', () => {
    put(MAIN, 'b.txt', 'later\n');
    commit(MAIN, 'main moves');
    const before = git(other, 'rev-parse', 'HEAD');
    expect(resolveDurationsInWorktree('pre')).toEqual({ ok: false, conflicts: [] });
    expect(git(other, 'rev-parse', 'HEAD')).toBe(before);
  });
  it('does not remove the other branch worktree after a merge', () => {
    expect(removeBranchWorktree(args('pre'), join(MAIN, '.git'))).toBe('kept pre (branch has no worktree)');
    expect(existsSync(other)).toBe(true);
  });
});
