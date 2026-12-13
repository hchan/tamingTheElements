import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { findWorktree, mergeSubject, runBatch, type MergeFn } from '../../tools/ci/merge-batch';

// The PC gate host has no global git identity: run the whole file with none (the
// code under test spawns git with process.env), so a fixture must carry its own.
const IDENT_KEYS = ['HOME', 'GIT_CONFIG_NOSYSTEM', 'GIT_CONFIG_GLOBAL', 'GIT_CONFIG_COUNT', 'GIT_CONFIG_KEY_0', 'GIT_CONFIG_VALUE_0'];
const savedEnv: Record<string, string | undefined> = {};
let noHome = '';
beforeAll(() => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  noHome = mkdtempSync(join(process.cwd(), '.scratch', 'merge-batch-home-'));
  for (const k of IDENT_KEYS) savedEnv[k] = process.env[k];
  Object.assign(process.env, {
    HOME: noHome, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'user.useConfigOnly', GIT_CONFIG_VALUE_0: 'true',
  });
});
afterAll(() => {
  for (const k of IDENT_KEYS) Reflect.deleteProperty(process.env, k);
  for (const k of IDENT_KEYS) { const v = savedEnv[k]; if (v !== undefined) process.env[k] = v; }
  rmSync(noHome, { recursive: true, force: true });
});

function sh(cwd: string, ...a: string[]): string {
  const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, encoding: 'utf8', timeout: 60_000 });
  expect(r.stderr, a.join(' ')).toBe('');
  expect(r.status, a.join(' ')).toBe(0);
  return r.stdout.trim();
}

function fixture(): { root: string; repo: string; wt: (b: string) => string } {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  const root = mkdtempSync(join(process.cwd(), '.scratch', 'merge-batch-'));
  const repo = join(root, 'repo');
  mkdirSync(repo);
  sh(repo, 'init', '-q', '-b', 'main');
  sh(repo, 'config', 'user.name', 't');
  sh(repo, 'config', 'user.email', 't@t');
  writeFileSync(join(repo, 'a.txt'), 'base\n');
  sh(repo, 'add', '.');
  sh(repo, 'commit', '-q', '-m', 'base');
  const wt = (b: string): string => join(root, b);
  const branch = (b: string, file: string, text: string, subject: string): void => {
    sh(repo, 'worktree', 'add', '-q', '-b', b, wt(b), 'main');
    writeFileSync(join(wt(b), file), text);
    sh(wt(b), 'add', '.');
    sh(wt(b), 'commit', '-q', '-m', subject);
  };
  branch('ok1', 'b.txt', 'b\n', 'Merge thing one (wp-1)');
  branch('clash', 'a.txt', 'clash\n', 'clash change');
  branch('ok2', 'c.txt', 'c\n', 'thing two (wp-2)');
  writeFileSync(join(repo, 'a.txt'), 'main moved\n');
  writeFileSync(join(repo, 'd.txt'), 'd\n');
  sh(repo, 'add', '.');
  sh(repo, 'commit', '-q', '-m', 'main moves');
  return { root, repo, wt };
}

describe('merge-batch', () => {
  it('finds worktrees and strips a leading Merge from the subject', () => {
    const f = fixture();
    try {
      expect(findWorktree(f.repo, 'ok1')).toContain('ok1');
      expect(findWorktree(f.repo, 'nope')).toBeUndefined();
      expect(mergeSubject(f.repo, 'ok1')).toBe('thing one (wp-1)');
      expect(mergeSubject(f.repo, 'ok2')).toBe('thing two (wp-2)');
    } finally { rmSync(f.root, { recursive: true, force: true }); }
  });

  it('rebases, reports conflict and continues, merges the rest', () => {
    const f = fixture();
    try {
      const calls: string[] = [];
      const merge: MergeFn = (b, subject, fix) => { calls.push(`${b}|${subject}|${String(fix)}`); return 0; };
      const rows = runBatch(f.repo, ['ok1', 'clash', 'ok2'], true, merge);
      expect(rows.map((r) => `${r.branch}:${r.status}`)).toEqual(['ok1:merged', 'clash:conflict', 'ok2:merged']);
      expect(calls).toEqual(['ok1|thing one (wp-1)|true', 'ok2|thing two (wp-2)|true']);
      // ok1 was rebased onto the moved main
      expect(sh(f.wt('ok1'), 'rev-list', '--count', 'main..HEAD')).toBe('1');
      expect(sh(f.wt('ok1'), 'rev-list', '--count', 'HEAD..main')).toBe('0');
      // clash: rebase aborted, clean tree, still on its branch
      expect(sh(f.wt('clash'), 'status', '--porcelain')).toBe('');
      expect(sh(f.wt('clash'), 'rev-parse', '--abbrev-ref', 'HEAD')).toBe('clash');
      expect(sh(f.wt('clash'), 'rev-list', '--count', 'HEAD..main')).toBe('1');
    } finally { rmSync(f.root, { recursive: true, force: true }); }
  });

  it('a non-conflict merge failure stops the batch', () => {
    const f = fixture();
    try {
      const calls: string[] = [];
      const merge: MergeFn = (b) => { calls.push(b); return b === 'ok1' ? 7 : 0; };
      const rows = runBatch(f.repo, ['ok1', 'ok2'], false, merge);
      expect(rows).toEqual([{ branch: 'ok1', status: 'failed', detail: 'merge:queue exit 7' }]);
      expect(calls).toEqual(['ok1']);
    } finally { rmSync(f.root, { recursive: true, force: true }); }
  });

  it('a branch with no worktree is a failure that stops the batch', () => {
    const f = fixture();
    try {
      const rows = runBatch(f.repo, ['ghost', 'ok1'], false, () => 0);
      expect(rows.map((r) => `${r.branch}:${r.status}`)).toEqual(['ghost:failed']);
    } finally { rmSync(f.root, { recursive: true, force: true }); }
  });
});
