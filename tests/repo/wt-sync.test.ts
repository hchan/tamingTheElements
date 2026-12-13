import { afterEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { syncToMain } from '../../tools/ci/wt-sync';

/** Runs git; stderr is captured and must stay empty (no "adding embedded git repository" hint). */
const g = (cwd: string, ...a: string[]) => {
  const r = spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd, encoding: 'utf8', timeout: 60_000 });
  expect(r.stderr, `git ${a.join(' ')}`).toBe('');
  expect(r.status, `git ${a.join(' ')}`).toBe(0);
  return r.stdout.trim();
};

const roots: string[] = [];
afterEach(() => { for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true }); });

function setup() {
  const root = mkdtempSync(join(resolve('.scratch'), 'wtsync-'));
  roots.push(root);
  const repo = join(root, 'repo');
  mkdirSync(repo);
  g(repo, 'init', '-q', '-b', 'main');
  writeFileSync(join(repo, 'a'), '1');
  g(repo, 'add', '.');
  g(repo, 'commit', '-qm', 'one');
  const wt = join(root, 'wt');
  g(repo, 'worktree', 'add', '-q', wt, '-b', 'agent');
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
