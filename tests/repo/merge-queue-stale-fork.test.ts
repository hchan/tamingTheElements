import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { parseArgs } from '../../tools/ci/merge-queue';
import { forkBehind, MAX_FORK_BEHIND, staleForkMessage } from '../../tools/ci/merge-queue-pure';

const root = resolve('.scratch', 'merge-queue-stale-fork');
const git = (cwd: string, ...a: string[]): string =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...a], { cwd, encoding: 'utf8', timeout: 60_000 });

/** Throwaway repo whose branch `b` forked from main, then main gained `ahead` commits. */
function repo(name: string, ahead: number): string {
  const d = resolve(root, name);
  rmSync(d, { recursive: true, force: true });
  mkdirSync(d, { recursive: true });
  git(d, 'init', '-q', '-b', 'main');
  git(d, 'commit', '-q', '--allow-empty', '-m', 'base');
  git(d, 'branch', 'b');
  for (let i = 0; i < ahead; i++) {
    writeFileSync(resolve(d, 'f.txt'), String(i));
    git(d, 'add', '.');
    git(d, 'commit', '-q', '-m', `c${String(i)}`);
  }
  return d;
}

describe('merge:queue stale fork', () => {
  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });
  it('refuses a branch one over the limit', () => {
    const behind = forkBehind('b', repo('stale', MAX_FORK_BEHIND + 1));
    expect(behind).toBe(21);
    expect(staleForkMessage('b', behind)).toContain('--allow-stale');
  });
  it('passes a branch 5 behind', () => {
    expect(staleForkMessage('b', forkBehind('b', repo('fresh', 5)))).toBeUndefined();
  });
  it('counts first-parent commits, not side-branch commits of merges', () => {
    const d = repo('merges', 0);
    git(d, 'checkout', '-q', '-b', 'side');
    for (let i = 0; i < 30; i++) git(d, 'commit', '-q', '--allow-empty', '-m', `s${String(i)}`);
    git(d, 'checkout', '-q', 'main');
    git(d, 'merge', '-q', '--no-ff', 'side', '-m', 'Merge side');
    expect(forkBehind('b', d)).toBe(1);
  });
  it('parses --allow-stale', () => {
    expect(parseArgs(['--allow-stale', 'b', 's'])).toMatchObject({ allowStale: true });
    expect(parseArgs(['b', 's'])).toMatchObject({ allowStale: false });
  });
  it('requires a positive --timeout', () => {
    for (const v of ['0', '-5', '']) expect(parseArgs(['b', 's', '--timeout', v])).toBeUndefined();
    for (const v of ['1e3', '0x10', ' 60', '1.5']) expect(parseArgs(['b', 's', '--timeout', v])).toBeUndefined();
    expect(parseArgs(['b', 's', '--timeout', '60'])).toMatchObject({ timeoutSec: 60 });
  });
});
