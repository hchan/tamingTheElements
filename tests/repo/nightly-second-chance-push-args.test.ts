import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { pushCleanNight, readPushStatus, type PushDeps } from '../../tools/ci/nightly-push';
import { finishStatus, pendingStatus } from '../../tools/ci/nightly-status';

const OLD = 'a'.repeat(40);
const TIP = 'b'.repeat(40);

let dir = '';
beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'sc-push-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

/** Fake git/corepack/gh: OLD is an ancestor of main and descends origin/main but is not in origin/main; main is TIP, 4 commits ahead. Nothing real runs. */
function fakeDeps(calls: string[][]): PushDeps {
  return {
    env: {},
    repo: dir,
    statusDir: dir,
    now: () => new Date(0),
    out: () => undefined,
    run: (cmd, args) => {
      calls.push([cmd, ...args]);
      const a = [...args];
      if (cmd === 'git' && a[0] === 'merge-base') return { code: a[2] === OLD && a[3] === 'origin/main' ? 1 : 0, stdout: '', stderr: '' };
      if (cmd === 'git' && a[0] === 'rev-parse' && a[1] === 'main') return { code: 0, stdout: `${TIP}\n`, stderr: '' };
      if (cmd === 'git' && a[0] === 'rev-parse') return { code: 1, stdout: '', stderr: '' };
      if (cmd === 'git' && a[0] === 'rev-list') return { code: 0, stdout: '4\n', stderr: '' };
      if (cmd === 'git' && a[0] === 'remote') return { code: 0, stdout: 'git@example.invalid:o/r.git\n', stderr: '' };
      return { code: 0, stdout: '', stderr: '' };
    },
  };
}

const green = () => finishStatus({ ...pendingStatus(OLD, 'raw-1', 's') }, 0, { passed: 3, failed: [], flaky: [] }, [], 'f', 'PC');

describe('pushCleanNight sha selection with a fake run', () => {
  it('second chance checks out, gates and pushes the tip, and records both shas and the uncovered commits', () => {
    const calls: string[][] = [];
    pushCleanNight(fakeDeps(calls), green(), 0, true);
    expect(calls.some((c) => c[0] === 'git' && c.includes('worktree') && c.includes(TIP))).toBe(true);
    expect(calls).toContainEqual(['git', 'push', 'origin', `${TIP}:main`]);
    expect(calls.some((c) => c.includes(OLD) && (c.includes('push') || c.includes('worktree') || c.includes('checkout')))).toBe(false);
    const s = readPushStatus(dir);
    expect(s?.pushed).toBe(true);
    expect(s?.sha).toBe(OLD);
    expect(s?.pushedSha).toBe(TIP);
    expect(s?.untestedLocal).toBe(4);
    expect(readFileSync(join(dir, 'nightly-push-status.json'), 'utf8')).toContain('pushedSha');
  });

  it('a normal clean night pushes exactly its tested sha', () => {
    const calls: string[][] = [];
    pushCleanNight(fakeDeps(calls), green(), 0);
    expect(calls.some((c) => c[0] === 'git' && c.includes('worktree') && c.includes(OLD))).toBe(true);
    expect(calls).toContainEqual(['git', 'push', 'origin', `${OLD}:main`]);
    expect(calls.some((c) => c.includes(TIP) && c.includes('push'))).toBe(false);
    expect(readPushStatus(dir)?.pushedSha).toBe(OLD);
  });
});
