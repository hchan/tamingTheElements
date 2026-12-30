import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { PushDeps } from '../../tools/ci/nightly-push';
import { readPushStatus } from '../../tools/ci/nightly-push';
import { finishStatus, pendingStatus } from '../../tools/ci/nightly-status';
import { pushSlot, type SlotDeps } from '../../tools/ci/push-slot';

// A torn nightly-precheck.json is UNKNOWN: every slot names it and pushes nothing. A missing file keeps today's behaviour.
const NOW = new Date(2026, 11, 11, 23, 5, 0).getTime();
let dir = '';
let saved: string | undefined;
beforeEach(() => {
  saved = process.env['TTE_PLATFORM'];
  process.env['TTE_PLATFORM'] = 'darwin';
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'push-slot-pc-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
  if (saved === undefined) delete process.env['TTE_PLATFORM']; else process.env['TTE_PLATFORM'] = saved;
});

function mk(calls: string[][], waited: number[]): SlotDeps {
  const push: PushDeps = {
    env: {}, repo: dir, statusDir: dir, now: () => new Date(NOW), out: () => undefined, sleepSync: () => undefined,
    run: (cmd, args) => { calls.push([cmd, ...args]); return { code: 1, stdout: '', stderr: '' }; },
  };
  const st = finishStatus(pendingStatus('a'.repeat(40), 'raw-1', 's'), 0, { passed: 3, failed: [], flaky: [] }, [], 'f', 'PC');
  return { push, lockLive: () => false, readNightly: () => st, waitForPrecheck: (ms) => { waited.push(ms); return false; } };
}

describe('pushSlot with a torn precheck file', () => {
  for (const slot of ['23', '02', '05'] as const) {
    it(`slot ${slot}: names "precheck file unusable", does not wait or push`, () => {
      writeFileSync(join(dir, 'nightly-precheck.json'), '{"schema":1,"sha":');
      const calls: string[][] = [];
      const waited: number[] = [];
      pushSlot(mk(calls, waited), slot, NOW);
      expect(waited).toEqual([]);
      expect(calls.some((c) => c[1] === 'push')).toBe(false);
      const s = readPushStatus(dir);
      expect(s).toMatchObject({ pushed: false, slot });
      expect(s?.blockers.join(' ')).toContain('precheck file unusable');
    });
  }
  it('missing file: unchanged (slot 23 still waits the bounded 100 minutes)', () => {
    const waited: number[] = [];
    pushSlot(mk([], waited), '23', NOW);
    expect(waited).toEqual([100 * 60_000, 40 * 60_000]); // wait-until.sh ends one call at 1 h
    expect(readPushStatus(dir)?.blockers.join(' ')).not.toContain('precheck file unusable');
  });
});
