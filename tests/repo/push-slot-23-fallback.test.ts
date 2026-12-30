import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { PushDeps } from '../../tools/ci/nightly-push';
import { readPushStatus } from '../../tools/ci/nightly-push';
import { finishStatus, pendingStatus } from '../../tools/ci/nightly-status';
import { pushSlot, type SlotDeps } from '../../tools/ci/push-slot';

// Slot 23 with no precheck row and a PC-green sha on main: pushes it without the 100 minute wait. Everything injected.
const G = 'd'.repeat(40);
const NOW = new Date(2026, 11, 11, 23, 5, 0).getTime();
let dir = '';
let saved: string | undefined;
beforeEach(() => {
  saved = process.env['TTE_PLATFORM'];
  process.env['TTE_PLATFORM'] = 'darwin';
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'push-slot-fb-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
  if (saved === undefined) delete process.env['TTE_PLATFORM']; else process.env['TTE_PLATFORM'] = saved;
});

function mk(calls: string[][], waited: number[]): SlotDeps {
  const push: PushDeps = {
    env: {}, repo: dir, statusDir: dir, now: () => new Date(NOW), out: () => undefined, sleepSync: () => undefined,
    run: (cmd, args) => {
      calls.push([cmd, ...args]);
      const a = [...args];
      const ok = (stdout = '', code = 0) => ({ code, stdout, stderr: '' });
      if (cmd === 'git' && a[0] === 'show') return ok(`${new Date(NOW - 5 * 3_600_000).toISOString()}\n`);
      if (cmd === 'git' && a[0] === 'merge-base') return ok('', a[2] === G && a[3] === 'origin/main' ? 1 : 0);
      if (cmd === 'git' && a[0] === 'rev-parse') return ok('', 1);
      if (cmd === 'git' && a[0] === 'rev-list') return ok('2\n');
      return ok();
    },
  };
  const st = finishStatus(pendingStatus('a'.repeat(40), 'raw-1', 's'), 0, { passed: 3, failed: [], flaky: [] }, [], 'f', 'PC');
  return { push, lockLive: () => false, readNightly: () => st, waitForPrecheck: (ms) => { waited.push(ms); return false; } };
}

describe('pushSlot 23 PC-green fallback', () => {
  it('no precheck row, PC red, PC green on main: pushes it with no wait', () => {
    writeFileSync(join(dir, 'pc-gate-status.json'), `${JSON.stringify({ sha: 'r'.repeat(40), state: 'red', lastGreenSha: G, updatedAt: new Date(NOW).toISOString() })}\n`);
    const calls: string[][] = [];
    const waited: number[] = [];
    pushSlot(mk(calls, waited), '23', NOW);
    expect(waited).toEqual([]);
    expect(calls.filter((c) => c[0] === 'git' && c[1] === 'push')).toHaveLength(1);
    expect(calls.find((c) => c[1] === 'push')?.join(' ')).toContain(`${G}:`);
    expect(readPushStatus(dir)).toMatchObject({ pushed: true, slot: '23', sha: G });
  });
  it('no precheck row and no PC green: still waits the bounded 100 minutes, then refuses', () => {
    const calls: string[][] = [];
    const waited: number[] = [];
    pushSlot(mk(calls, waited), '23', NOW);
    expect(waited).toEqual([100 * 60_000, 40 * 60_000]); // wait-until.sh ends one call at 1 h
    expect(calls.some((c) => c[1] === 'push')).toBe(false);
    expect(readPushStatus(dir)?.pushed).toBe(false);
  });
});
