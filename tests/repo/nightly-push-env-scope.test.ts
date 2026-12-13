import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { noPushEnv, originUrl } from '../../tools/ci/nightly-fix-logic-claude';

// nightly-gate-origin-scoped-push-block: the nightly gate env must block pushes to the REAL origin only; a blanket remote.origin.pushurl
// leaked into every temp repo the gate's tests create (their `git push origin main` failed; precheck 2026-11-30 on a tree older than the test-side strip).
const root = mkdtempSync(join(resolve('.scratch'), 'push-scope-'));
afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

const git = (cwd: string, env: NodeJS.ProcessEnv, ...a: string[]): string =>
  execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { timeout: 60_000, cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

function repoWithOrigin(name: string): { work: string; bare: string } {
  const bare = join(root, `${name}.git`);
  const work = join(root, name);
  mkdirSync(work, { recursive: true });
  git(root, {}, 'init', '-q', '--bare', '-b', 'main', bare);
  git(work, {}, 'init', '-q', '-b', 'main');
  git(work, {}, 'remote', 'add', 'origin', bare);
  writeFileSync(join(work, 'f'), 'x');
  git(work, {}, 'add', 'f');
  git(work, {}, 'commit', '-q', '-m', 'c');
  return { work, bare };
}

describe('noPushEnv with the origin url', () => {
  it('blocks a push to the real origin but lets a fixture repo push to its own origin', () => {
    const real = repoWithOrigin('real');
    const fixture = repoWithOrigin('fixture');
    const env = { ...process.env, ...noPushEnv({ PATH: process.env['PATH'] }, originUrl({ code: 0, stdout: `${real.bare}\n` })) };
    expect(() => git(real.work, env, 'push', '-q', 'origin', 'main')).toThrow();
    expect(() => git(fixture.work, env, 'push', '-q', 'origin', 'main')).not.toThrow();
  });

  it('children see no repo-selecting GIT_* var even when the parent env has a bogus GIT_DIR', () => {
    const e = noPushEnv({ PATH: process.env['PATH'], GIT_DIR: '/nonexistent/bogus', GIT_WORK_TREE: '/nonexistent', GIT_INDEX_FILE: '/nonexistent/i' }, 'file:///x');
    expect(Object.keys(e).filter((k) => /^GIT_/.test(k)).sort()).toEqual(['GIT_CONFIG_COUNT', 'GIT_CONFIG_KEY_0', 'GIT_CONFIG_VALUE_0']);
    const { work } = repoWithOrigin('bogus');
    expect(git(work, { ...process.env, ...e }, 'rev-parse', '--show-toplevel').trim()).toBe(resolve(work));
  });

  it('falls back to the blanket pushurl without a url, and originUrl rejects failures and blanks', () => {
    expect(noPushEnv({}).GIT_CONFIG_KEY_0).toBe('remote.origin.pushurl');
    expect(originUrl({ code: 128, stdout: 'x' })).toBeUndefined();
    expect(originUrl({ code: 0, stdout: ' \n' })).toBeUndefined();
  });
});
