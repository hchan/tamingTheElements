import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readCandidates } from '../../tools/ci/auto-queue-chain';

// readCandidates has no path parameter; it runs git through execFileSync, which inherits GIT_DIR. The fixture repo lives in the
// worktree .scratch/ and GIT_DIR points at it, so the real repo is never read.
const root = resolve(__dirname, '../../.scratch/auto-queue-chain-read-candidates-test/fixture');
const gitDir = resolve(root, '.git');
const g = (...args: string[]): string =>
  execFileSync(
    'git',
    ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...args],
    { cwd: root, encoding: 'utf8', env: { ...process.env, GIT_DIR: gitDir, GIT_WORK_TREE: root }, timeout: 60_000 },
  ).trim();
const commit = (msg: string): void => {
  g('commit', '--allow-empty', '-m', msg);
};

let savedGitDir: string | undefined;
let savedWorkTree: string | undefined;

beforeEach(() => {
  rmSync(root, { recursive: true, force: true });
  mkdirSync(root, { recursive: true });
  execFileSync('git', ['init', '-q', '-b', 'main', root], { timeout: 60_000 });
  commit('base');
  savedGitDir = process.env['GIT_DIR'];
  savedWorkTree = process.env['GIT_WORK_TREE'];
  process.env['GIT_DIR'] = gitDir;
  process.env['GIT_WORK_TREE'] = root;
});

afterEach(() => {
  if (savedGitDir === undefined) delete process.env['GIT_DIR'];
  else process.env['GIT_DIR'] = savedGitDir;
  if (savedWorkTree === undefined) delete process.env['GIT_WORK_TREE'];
  else process.env['GIT_WORK_TREE'] = savedWorkTree;
  rmSync(root, { recursive: true, force: true });
});

describe('readCandidates', () => {
  it('returns branch, commits ahead of main and the tip subject for each wt-* branch', () => {
    g('checkout', '-q', '-b', 'wt-ahead');
    commit('first');
    commit('Tip of ahead');
    g('checkout', '-q', 'main');
    g('branch', 'wt-merged');
    expect(readCandidates()).toEqual([
      { branch: 'wt-ahead', ahead: 2, subject: 'Tip of ahead' },
      { branch: 'wt-merged', ahead: 0, subject: 'base' },
    ]);
  });

  it('ignores branches that are not wt-*', () => {
    g('branch', 'feature-x');
    g('branch', 'mywt-x');
    g('branch', 'wt-only');
    expect(readCandidates().map((c) => c.branch)).toEqual(['wt-only']);
  });

  it('lists branches in name order, each once', () => {
    for (const n of ['wt-c', 'wt-a', 'wt-b']) g('branch', n);
    expect(readCandidates().map((c) => c.branch)).toEqual(['wt-a', 'wt-b', 'wt-c']);
  });

  it('keeps a subject with spaces and punctuation whole', () => {
    g('checkout', '-q', '-b', 'wt-s');
    commit('Fix "quoted" thing: a | b (wt-x)');
    expect(readCandidates()[0]?.subject).toBe('Fix "quoted" thing: a | b (wt-x)');
  });

  it('returns an empty list when there is no wt-* branch', () => {
    expect(readCandidates()).toEqual([]);
  });

  it('throws, rather than returning an empty list, when main is missing', () => {
    g('branch', 'wt-x');
    g('branch', '-m', 'main', 'trunk');
    expect(() => readCandidates()).toThrow();
  });

  it('throws, rather than returning an empty list, when the repository is missing', () => {
    process.env['GIT_DIR'] = resolve(root, 'no-such-git-dir');
    expect(() => readCandidates()).toThrow();
  });
});
