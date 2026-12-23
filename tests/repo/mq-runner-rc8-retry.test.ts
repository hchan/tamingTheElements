import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gitHealDeps, retryStaleFork } from '../../tools/ci/mq-auto-merge-main';

const sh = (cwd: string, ...args: string[]): void => void spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, timeout: 60_000 });

describe('mq-runner rc 8 (stale fork) retry', () => {
  it('merges main on the first rc 8 and requeues; a second rc 8 for the branch does not', () => {
    const merged: string[] = [];
    const deps = { worktreeOf: (b: string) => `/wt/${b}`, mergeMain: (wt: string) => (merged.push(wt), true) };
    const retried = new Set<string>();
    expect(retryStaleFork('mq-a', retried, deps)).toBe(true);
    expect(retryStaleFork('mq-a', retried, deps)).toBe(false);
    expect(merged).toEqual(['/wt/mq-a']);
  });
  it('does not requeue when the merge fails (conflict) or there is no worktree', () => {
    expect(retryStaleFork('x', new Set(), { worktreeOf: () => '/w', mergeMain: () => false })).toBe(false);
    expect(retryStaleFork('y', new Set(), { worktreeOf: () => undefined, mergeMain: () => true })).toBe(false);
  });
  it('a conflicting merge is aborted, leaving the worktree clean', () => {
    const d = mkdtempSync(join(resolve('.scratch'), 'rc8-'));
    sh(d, 'init', '-q', '-b', 'main');
    writeFileSync(join(d, 'f'), 'a\n');
    sh(d, 'add', '.');
    sh(d, 'commit', '-qm', 'base');
    sh(d, 'checkout', '-qb', 'br');
    writeFileSync(join(d, 'f'), 'branch\n');
    sh(d, 'commit', '-qam', 'br');
    sh(d, 'checkout', '-q', 'main');
    writeFileSync(join(d, 'f'), 'main\n');
    sh(d, 'commit', '-qam', 'm');
    sh(d, 'checkout', '-q', 'br');
    expect(gitHealDeps.mergeMain(d)).toBe(false);
    expect(spawnSync('git', ['status', '--porcelain'], { cwd: d, encoding: 'utf8', timeout: 60_000 }).stdout).toBe('');
    expect(spawnSync('git', ['rev-parse', '-q', '--verify', 'MERGE_HEAD'], { cwd: d, timeout: 60_000 }).status).not.toBe(0);
  });
});
