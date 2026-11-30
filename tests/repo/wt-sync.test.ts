import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { syncToMain } from '../../tools/ci/wt-sync';

const g = (cwd: string, ...a: string[]) =>
  execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd, encoding: 'utf8' }).trim();

function setup() {
  mkdirSync('.scratch', { recursive: true });
  const repo = mkdtempSync(join('.scratch', 'wtsync-'));
  g(repo, 'init', '-q', '-b', 'main');
  writeFileSync(join(repo, 'a'), '1');
  g(repo, 'add', '.');
  g(repo, 'commit', '-qm', 'one');
  const wt = join(repo, 'wt');
  g(repo, 'worktree', 'add', '-q', 'wt', '-b', 'agent');
  writeFileSync(join(repo, 'b'), '2');
  g(repo, 'add', '.');
  g(repo, 'commit', '-qm', 'two');
  return { repo, wt };
}

describe('wt:sync', () => {
  it('fast-forwards a stale worktree to main', () => {
    const { repo, wt } = setup();
    const r = syncToMain(wt);
    expect(r.ok).toBe(true);
    expect(g(wt, 'rev-parse', 'HEAD')).toBe(g(repo, 'rev-parse', 'main'));
  });
  it('refuses when dirty', () => {
    const { wt } = setup();
    writeFileSync(join(wt, 'a'), 'x');
    expect(syncToMain(wt).ok).toBe(false);
  });
  it('refuses when diverged', () => {
    const { wt } = setup();
    writeFileSync(join(wt, 'c'), '3');
    g(wt, 'add', '.');
    g(wt, 'commit', '-qm', 'own');
    expect(syncToMain(wt).ok).toBe(false);
  });
});
