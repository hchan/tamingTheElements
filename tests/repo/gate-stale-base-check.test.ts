import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ALLOW_STALE_ENV, checkStaleBase } from '../../tools/ci/gate-stale-base';
import { MAX_FORK_BEHIND } from '../../tools/ci/merge-queue-pure';

const sh = (cwd: string, args: string[]): void => {
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, stdio: 'ignore' });
};

const dirs: string[] = [];
/** Temp repo in the worktree .scratch/: `work` forked at c0, then `ahead` empty commits on the main branch; `work` checked out. */
const repo = (ahead: number, mainBranch = 'main'): string => {
  mkdirSync('.scratch', { recursive: true });
  const dir = mkdtempSync(join('.scratch', 'stale-check-'));
  dirs.push(dir);
  sh(dir, ['init', '-q', '-b', mainBranch]);
  sh(dir, ['commit', '-q', '--allow-empty', '-m', 'c0']);
  sh(dir, ['branch', 'work']);
  for (let i = 0; i < ahead; i++) sh(dir, ['commit', '-q', '--allow-empty', '-m', `m${String(i)}`]);
  sh(dir, ['checkout', '-q', 'work']);
  return dir;
};
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('checkStaleBase (git wrapper)', () => {
  it('fresh base passes silently', () => {
    expect(checkStaleBase(repo(0), {})).toEqual({ refuse: false, message: undefined });
  });
  it('exactly at the limit still passes', () => {
    expect(checkStaleBase(repo(MAX_FORK_BEHIND), {}).refuse).toBe(false);
  });
  it('base past the limit refuses and names the distance and gate', () => {
    const v = checkStaleBase(repo(MAX_FORK_BEHIND + 1), {}, 'gate:commit');
    expect(v.refuse).toBe(true);
    expect(v.message).toContain(`gate:commit: base is ${String(MAX_FORK_BEHIND + 1)} first-parent commits behind main`);
  });
  it('the env opt-out turns the refusal into a warning', () => {
    const v = checkStaleBase(repo(MAX_FORK_BEHIND + 1), { [ALLOW_STALE_ENV]: '1' });
    expect(v.refuse).toBe(false);
    expect(v.message).toMatch(/^WARNING/);
  });
  // KNOWN-BUG:gate-stale-base-test: any git failure (no main ref, not a repo) is swallowed as "0 behind", a silent pass.
  it.fails('a missing main ref must surface, not pass', () => {
    const v = checkStaleBase(repo(0, 'trunk'), {});
    expect(v.refuse || v.message !== undefined).toBe(true);
  });
  // KNOWN-BUG:gate-stale-base-test
  it.fails('a directory that is not a git repo must surface, not pass', () => {
    mkdirSync('.scratch', { recursive: true });
    const dir = mkdtempSync(join('.scratch', 'stale-nogit-'));
    dirs.push(dir);
    const v = checkStaleBase(dir, {});
    expect(v.refuse || v.message !== undefined).toBe(true);
  });
});
