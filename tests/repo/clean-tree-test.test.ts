import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { cleanEnv, needsCleanTree, vitestArgs, syncCleanTree, withCleanWorktree, type TreeGit } from '../../tools/ci/clean-tree-test';
import { appendRun, readRuns, type RunRow } from '../../tools/ci/run-ledger';

import { repoRoot as ROOT } from './helpers/repo-root';
mkdirSync(join(ROOT, '.scratch'), { recursive: true });
const scratch = mkdtempSync(join(ROOT, '.scratch/clean-tree-test-'));
afterAll(() => { rmSync(scratch, { recursive: true, force: true }); });

const row: RunRow = { v: 1, runId: 'r1', event: 'end', kind: 'e2e', machine: 'mac', sha: 'a'.repeat(40), startedAt: '2026-12-01T00:00:00.000Z' };

describe('clean-tree-test planning', () => {
  it('applies to tools/ci and tests/repo diffs only', () => {
    expect(needsCleanTree(['tools/ci/x.ts'])).toBe(true);
    expect(needsCleanTree(['tests/repo/x.test.ts'])).toBe(true);
    expect(needsCleanTree(['src/core/x.ts', 'docs/a.md'])).toBe(false);
  });

  it('runs changed repo tests directly and other sources through related', () => {
    const all = () => true;
    expect(vitestArgs(['tests/repo/a.test.ts'], all)).toEqual(['run', '--project', 'repo', '--passWithNoTests', 'tests/repo/a.test.ts']);
    expect(vitestArgs(['tools/ci/a.ts', 'tests/repo/a.test.ts', 'docs/x.md'], all)).toEqual(['run', '--project', 'repo', '--passWithNoTests', 'related', 'tools/ci/a.ts', 'tests/repo/a.test.ts']);
    expect(vitestArgs(['tools/ci/gone.ts'], () => false)).toEqual(['run', '--project', 'repo', '--passWithNoTests']);
  });

  it('builds a Linux-like env', () => {
    const e = cleanEnv('/h', { HOME: '/real', TZ: 'Asia/Tokyo' });
    expect([e['TZ'], e['HOME'], e['TTE_PLATFORM']]).toEqual(['UTC', '/h', 'linux']);
  });
});

describe('clean worktree', () => {
  it('hides an untracked file that exists in place, and leaves a reusable worktree', () => {
    const untracked = join(scratch, 'untracked-fixture.txt');
    writeFileSync(untracked, 'only here');
    // A fixture test that reads a file by repo-relative path: passes in place, fails in the clean tree.
    const rel = `.scratch/${scratch.split('/').pop() ?? ''}/untracked-fixture.txt`;
    expect(existsSync(join(ROOT, rel))).toBe(true);
    expect(withCleanWorktree(ROOT, (dir) => existsSync(join(dir, rel)))).toBe(false);
    // Second run reuses the dir, and a stray file written into it last time is gone.
    const tree = join(ROOT, '.scratch/clean-tree/tree');
    writeFileSync(join(tree, 'stray.txt'), 'x');
    expect(withCleanWorktree(ROOT, (dir) => existsSync(join(dir, 'stray.txt')))).toBe(false);
  }, 120_000);

  it('contains tracked files of HEAD', () => {
    expect(withCleanWorktree(ROOT, (dir) => existsSync(join(dir, 'tools/ci/run-ledger.ts')))).toBe(true);
  });
});

describe('syncCleanTree', () => {
  const fake = (valid: boolean, failCheckout = false): { g: TreeGit; calls: string[] } => {
    const calls: string[] = [];
    const g: TreeGit = {
      valid: () => valid,
      run: (cwd, args) => {
        calls.push(args.join(' '));
        if (failCheckout && args[0] === 'checkout') throw new Error('broken');
      },
    };
    return { g, calls };
  };
  const dir = join(scratch, 'fake-tree');

  it('uses checkout and clean (no add) when the dir is a valid worktree', () => {
    const { g, calls } = fake(true);
    expect(syncCleanTree('/r', dir, 'abc', g)).toBe('reused');
    expect(calls).toEqual(['checkout --detach --force abc', 'clean -fdx -e node_modules']);
  });

  it('adds a fresh worktree when the dir is missing or invalid', () => {
    const { g, calls } = fake(false);
    expect(syncCleanTree('/r', dir, 'abc', g)).toBe('added');
    expect(calls).toContain(`worktree add --detach ${dir} abc`);
    expect(calls.some((c) => c.startsWith('checkout'))).toBe(false);
  });

  it('falls back to remove + add when checkout fails', () => {
    const { g, calls } = fake(true, true);
    expect(syncCleanTree('/r', dir, 'abc', g)).toBe('added');
    expect(calls).toEqual(['checkout --detach --force abc', `worktree remove --force ${dir}`, 'worktree prune', `worktree add --detach ${dir} abc`]);
  });
});

describe('run-ledger platform', () => {
  const saved = process.env['TTE_PLATFORM'];
  afterEach(() => {
    if (saved === undefined) delete process.env['TTE_PLATFORM']; else process.env['TTE_PLATFORM'] = saved;
  });

  it('behaves as on Linux under TTE_PLATFORM=linux', () => {
    process.env['TTE_PLATFORM'] = 'linux';
    expect(() => { appendRun(join(scratch, 'ledger-l'), row); }).toThrow(/Mac-only \(platform linux\)/);
  });

  it('appends under TTE_PLATFORM=darwin', () => {
    process.env['TTE_PLATFORM'] = 'darwin';
    expect(() => { appendRun(join(scratch, 'ledger-d'), row); }).not.toThrow();
    expect(readRuns(join(scratch, 'ledger-d'))).toEqual([row]);
  });
});
