import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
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
  // Replaced 447ea0377's "second chance pushes the tip": the tip has no e2e evidence; the second chance pushes only its e2e-evidenced sha.
  it('second chance gates and pushes its own e2e-evidenced sha, never main tip', () => {
    const calls: string[][] = [];
    pushCleanNight(fakeDeps(calls), green(), 0, true);
    expect(calls).toContainEqual(['git', 'push', 'origin', `${OLD}:main`]);
    expect(calls.some((c) => c.includes(TIP) && (c.includes('push') || c.includes('worktree') || c.includes('checkout')))).toBe(false);
    expect(calls).toContainEqual(['corepack', 'pnpm', 'gate:commit', '--full', '--force']);
    const s = readPushStatus(dir);
    expect(s?.pushed).toBe(true);
    expect(s?.pushedSha).toBe(OLD);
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
