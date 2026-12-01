import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { acquireLease } from '../../tools/ci/lease';
import { pushCleanNight, readPushStatus, type PushDeps } from '../../tools/ci/nightly-push';
import { PUSH_LEASE } from '../../tools/ci/pusher';
import { finishStatus, pendingStatus } from '../../tools/ci/nightly-status';

// The clean-night push lands through pushToMainSync (tools/ci/pusher.ts): lease, fetch, fast-forward re-check, plain push.
const OLD = 'a'.repeat(40);
const TIP = 'b'.repeat(40);
const START = new Date(2026, 10, 20, 2, 0, 0).getTime();

let dir = '';
beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'pusher-wire-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

interface Opts { pushCode?: number; originAfterGate?: boolean }
function fakeDeps(calls: string[][], o: Opts = {}): PushDeps {
  const t = { v: START };
  let gated = false;
  return {
    env: {}, repo: dir, statusDir: dir, now: () => new Date(t.v), out: () => undefined, sleepSync: (ms) => { t.v += ms; },
    run: (cmd, args) => {
      calls.push([cmd, ...args]);
      const a = [...args];
      const ok = (stdout = '', code = 0) => ({ code, stdout, stderr: code ? 'rejected' : '' });
      if (cmd === 'corepack' && a.includes('gate:commit')) gated = true;
      if (cmd === 'git' && a[0] === 'merge-base') {
        // OLD is not on origin, except (originAfterGate) once the gate has run: origin moved past it before the pusher fetched.
        const onOrigin = a[2] === OLD && a[3] === 'origin/main' && o.originAfterGate === true && gated;
        return ok('', a[2] === OLD && a[3] === 'origin/main' && !onOrigin ? 1 : 0);
      }
      if (cmd === 'git' && a[0] === 'rev-parse' && a[1] === 'main') return ok(`${TIP}\n`);
      if (cmd === 'git' && a[0] === 'rev-parse') return ok('', 1);
      if (cmd === 'git' && a[0] === 'rev-list') return ok('2\n');
      if (cmd === 'git' && a[0] === 'push') return ok('', o.pushCode ?? 0);
      return ok();
    },
  };
}
const green = () => finishStatus({ ...pendingStatus(OLD, 'raw-1', 's') }, 0, { passed: 3, failed: [], flaky: [] }, [], 'f', 'PC');
const pushes = (c: string[][]): number => c.filter((x) => x[0] === 'git' && x[1] === 'push').length;
const gh = (c: string[][]): number => c.filter((x) => x[0] === 'gh').length;

describe('pushCleanNight lands through the single pusher', () => {
  it('pushed: one plain push and the Pages dispatch', () => {
    const calls: string[][] = [];
    pushCleanNight(fakeDeps(calls), green(), START);
    expect(pushes(calls)).toBe(1);
    expect(gh(calls)).toBe(1);
    expect(readPushStatus(dir)).toMatchObject({ pushed: true, blockers: [] });
  });

  it('already on origin when the pusher fetches: success, no push, no Pages dispatch', () => {
    const calls: string[][] = [];
    pushCleanNight(fakeDeps(calls, { originAfterGate: true }), green(), START);
    expect(pushes(calls)).toBe(0);
    expect(gh(calls)).toBe(0);
    expect(readPushStatus(dir)).toMatchObject({ pushed: true, blockers: [] });
  });

  it('a live push lease held past the hard stop: not pushed, lease-held is the blocker', () => {
    expect(acquireLease(join(dir, 'tte-locks'), PUSH_LEASE, { ttlHard: 1e15, heartbeatMs: 1e15, now: () => START })).not.toBeNull();
    const calls: string[][] = [];
    pushCleanNight(fakeDeps(calls), green(), START);
    expect(pushes(calls)).toBe(0);
    expect(gh(calls)).toBe(0);
    const s = readPushStatus(dir);
    expect(s?.pushed).toBe(false);
    expect(s?.blockers.join(' ')).toContain('lease-held');
  });

  it('a rejected push: not pushed, no dispatch, the blocker says git push failed (not forced)', () => {
    const calls: string[][] = [];
    pushCleanNight(fakeDeps(calls, { pushCode: 1 }), green(), START);
    expect(gh(calls)).toBe(0);
    const s = readPushStatus(dir);
    expect(s?.pushed).toBe(false);
    expect(s?.blockers.join(' ')).toContain('git push failed (not forced)');
  });
});
