import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { integrateMain } from '../../tools/ci/nightly-fix-land';
import { mergeSubjectFor } from '../../tools/ci/redmain-fix-logic';

const NOON = new Date(2026, 10, 27, 12, 0);
let root: string;
let repo: string;
let wt: string;
let T: string;
let O: string;
let F: string;
const env = { PATH: process.env['PATH'] ?? '', HOME: process.env['HOME'] ?? '', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null' };
const git = (cwd: string, ...a: string[]): string => {
  const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { timeout: 60_000, cwd, env, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${a.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
};
const put = (cwd: string, f: string, body: string): void => {
  mkdirSync(join(cwd, f, '..'), { recursive: true });
  writeFileSync(join(cwd, f), body);
};
const deps = (): Parameters<typeof integrateMain>[0] => ({
  env, repo, statusDir: join(root, 'status'), now: () => NOON, out: () => undefined,
  run: (cmd, args, cwd, e) => {
    const r = spawnSync(cmd, args, { timeout: 60_000, cwd, env: e, encoding: 'utf8' });
    return { code: r.status ?? 1, stdout: r.stdout, stderr: r.stderr };
  },
});
/** M = F merged --no-ff onto O in a detached worktree, as redmain-fix builds it. */
const buildM = (extra?: [string, string]): string => {
  git(repo, 'worktree', 'add', '-q', '--detach', wt, O);
  if (extra) {
    git(repo, 'checkout', '-q', '-b', 'other', F);
    put(repo, extra[0], extra[1]);
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'extra');
    F = git(repo, 'rev-parse', 'HEAD');
    git(repo, 'checkout', '-q', 'main');
  }
  git(wt, 'merge', '--no-ff', '-q', '-m', mergeSubjectFor(T), F);
  return git(wt, 'rev-parse', 'HEAD');
};

describe('redmain-fix landing against a real repo', () => {
  beforeEach(() => {
    root = mkdtempSync(join(resolve('.scratch'), 'redmain-real-'));
    repo = join(root, 'repo');
    wt = join(root, 'wt');
    const origin = join(root, 'origin.git');
    mkdirSync(repo);
    git(repo, 'init', '-q', '-b', 'main');
    put(repo, 'src/ui/x.ts', 'export const a = 0;\n');
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'base');
    T = git(repo, 'rev-parse', 'HEAD');
    git(root, 'init', '-q', '--bare', origin);
    git(repo, 'remote', 'add', 'origin', origin);
    git(repo, 'push', '-q', 'origin', 'main');
    git(repo, 'checkout', '-q', '-b', 'redmain-fix/x');
    put(repo, 'src/ui/x.ts', 'export const a = 1;\n');
    git(repo, 'commit', '-q', '-am', 'fix');
    F = git(repo, 'rev-parse', 'HEAD');
    git(repo, 'checkout', '-q', 'main');
    put(repo, 'docs/other.md', 'moved on\n');
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'main moved');
    O = git(repo, 'rev-parse', 'HEAD');
  });
  afterEach(() => { rmSync(root, { recursive: true, force: true }); });

  it('main moved to O: M built on O fast-forwards main, subject is the fixer subject, origin is untouched', () => {
    const M = buildM();
    const r = integrateMain(deps(), M, T, '2026-11-27', NOON.getTime());
    expect(r.how).toBe('ff');
    expect(git(repo, 'rev-parse', 'main')).toBe(M);
    expect(git(repo, 'log', '-1', '--format=%s', 'main')).toBe(mergeSubjectFor(T));
    expect(git(repo, 'log', '-1', '--format=%s', 'main')).toMatch(/\(redmain-fix\)$/);
    expect(git(repo, 'rev-parse', 'origin/main')).toBe(T);
    expect(git(root, '--git-dir=origin.git', 'rev-parse', 'main')).toBe(T);
  });
  it('a dirty tracked file in main refuses the landing and leaves no merge in progress', () => {
    const M = buildM();
    put(repo, 'src/ui/x.ts', 'dirty\n');
    const r = integrateMain(deps(), M, T, '2026-11-27', NOON.getTime());
    expect(r.how).toBe('refused');
    expect(git(repo, 'rev-parse', 'main')).toBe(O);
    expect(spawnSync('git', ['rev-parse', '-q', '--verify', 'MERGE_HEAD'], { timeout: 60_000, cwd: repo, env }).status).not.toBe(0);
  });
  it('a merge touching tools/ is refused by the allowlist', () => {
    const M = buildM(['tools/ci/known-red.json', '{}\n']);
    const r = integrateMain(deps(), M, T, '2026-11-27', NOON.getTime());
    expect(r.how).toBe('refused');
    expect(git(repo, 'rev-parse', 'main')).toBe(O);
  });
});
