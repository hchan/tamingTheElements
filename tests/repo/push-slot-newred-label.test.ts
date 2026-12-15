import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { NightlyStatus } from '../../tools/ci/nightly-status';
import type { PushDeps } from '../../tools/ci/nightly-push';
import { readPushStatus } from '../../tools/ci/nightly-push';
import { finishStatus, pendingStatus } from '../../tools/ci/nightly-status';
import { pushSlot, type SlotDeps } from '../../tools/ci/push-slot';

// Slot 23 new-red: the recorded sha names the run the red verdict came from, not tonight's pick. Everything injected.
const G = 'd'.repeat(40);
const A = 'a'.repeat(40);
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

const B = 'b'.repeat(40);
function seq<T>(first: T, rest: T): () => T {
  let n = 0;
  return () => (n++ === 0 ? first : rest);
}
function mk(calls: string[][], waited: number[], later?: NightlyStatus): SlotDeps {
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
  const st = finishStatus(pendingStatus(A, 'raw-1', 's'), 1, { passed: 1, failed: [{ file: 'x.spec.ts', title: 't' }], flaky: [] }, [], 'f', 'PC');
  return { push, lockLive: () => false, readNightly: later ? seq(st, later) : () => st, waitForPrecheck: (ms) => { waited.push(ms); return false; } };
}

describe('pushSlot 23 new-red label', () => {
  it('records the red run sha (not the PC-green pick) next to the new-red verdict', () => {
    writeFileSync(join(dir, 'pc-gate-status.json'), `${JSON.stringify({ sha: 'r'.repeat(40), state: 'red', lastGreenSha: G, updatedAt: new Date(NOW).toISOString() })}\n`);
    pushSlot(mk([], []), '23', NOW);
    expect(readPushStatus(dir)).toMatchObject({ pushed: false, verdict: 'new-red', sha: A });
  });

  it('names tonight\'s pending run as pending next to the red record', () => {
    writeFileSync(join(dir, 'pc-gate-status.json'), `${JSON.stringify({ sha: 'r'.repeat(40), state: 'red', lastGreenSha: G, updatedAt: new Date(NOW).toISOString() })}\n`);
    expect(pushSlot(mk([], [], pendingStatus(B, 'raw-2', 's')), '23', NOW)).toBe(0);
    const s = readPushStatus(dir);
    expect(s).toMatchObject({ pushed: false, verdict: 'new-red', sha: A });
    expect(s?.blockers).toContain("tonight's run at bbbbbbb is pending");
  });
});
