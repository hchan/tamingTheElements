import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { cleanEnv, needsCleanTree, vitestArgs, withCleanWorktree } from '../../tools/ci/clean-tree-test';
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
  it('hides an untracked file that exists in place, and removes the temp worktree afterwards', () => {
    const untracked = join(scratch, 'untracked-fixture.txt');
    writeFileSync(untracked, 'only here');
    // A fixture test that reads a file by repo-relative path: passes in place, fails in the clean tree.
    const rel = `.scratch/${scratch.split('/').pop() ?? ''}/untracked-fixture.txt`;
    expect(existsSync(join(ROOT, rel))).toBe(true);
    let tree = '';
    const seen = withCleanWorktree(ROOT, (dir) => { tree = dir; return existsSync(join(dir, rel)); });
    expect(seen).toBe(false);
    expect(existsSync(tree)).toBe(false);
    expect(execFileSync('git', ['worktree', 'list', '--porcelain'], { cwd: ROOT, encoding: 'utf8', timeout: 60_000 })).not.toContain(tree);
  });

  it('contains tracked files of HEAD', () => {
    expect(withCleanWorktree(ROOT, (dir) => existsSync(join(dir, 'tools/ci/run-ledger.ts')))).toBe(true);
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
