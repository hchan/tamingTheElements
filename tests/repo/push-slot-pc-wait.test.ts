import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readPushStatus, type PushDeps } from '../../tools/ci/nightly-push';
import { finishStatus, pendingStatus } from '../../tools/ci/nightly-status';
import type { Deps } from '../../tools/ci/pc-gate';
import { readStored } from '../../tools/ci/pc-gate-store';
import { pushSlot, type SlotDeps } from '../../tools/ci/push-slot';
import { collectPendingGate, main, realWaitForPcGate } from '../../tools/ci/push-slot-pc-wait';

// Slot 23 with a PC gate still pending at the precheck-green sha (night of 2026-12-29). Everything injected: no git, PC or origin.
const SHA = 'c'.repeat(40);
const NOW = new Date(2026, 11, 29, 23, 14, 0).getTime();
const MIN = 60_000;
let dir = '';
let saved: string | undefined;
beforeEach(() => {
  saved = process.env['TTE_PLATFORM'];
  process.env['TTE_PLATFORM'] = 'darwin';
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'push-slot-pcw-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
  if (saved === undefined) delete process.env['TTE_PLATFORM']; else process.env['TTE_PLATFORM'] = saved;
});

const writeJson = (name: string, v: unknown): void => { writeFileSync(join(dir, name), `${JSON.stringify(v)}\n`); };
const gate = (state: string, extra: Record<string, unknown> = {}): void => { writeJson('pc-gate-status.json', { sha: SHA, state, updatedAt: new Date(NOW).toISOString(), ...extra }); };
const precheck = (): void => { writeJson('nightly-precheck.json', { schema: 1, sha: SHA, pass: true, finishedAt: new Date(NOW - 2 * MIN).toISOString() }); };

interface Wait { sha: string; maxMs: number }
/** `after`: what the gate reads after the wait; absent means it stays pending for the whole wait (clamped to 1 h like wait-until.sh). */
function mk(calls: string[][], waits: Wait[], after?: string, lockAfterWait = false): SlotDeps {
  const t = { v: NOW };
  const push: PushDeps = {
    env: {}, repo: dir, statusDir: dir, now: () => new Date(t.v), out: () => undefined, sleepSync: () => undefined,
    run: (cmd, args) => {
      calls.push([cmd, ...args]);
      const a = [...args];
      const ok = (stdout = '', code = 0) => ({ code, stdout, stderr: '' });
      if (cmd === 'git' && a[0] === 'merge-base') return ok('', a[2] === SHA && a[3] === 'origin/main' ? 1 : 0);
      if (cmd === 'git' && a[0] === 'rev-parse') return ok('', 1);
      if (cmd === 'git' && a[0] === 'rev-list') return ok('2\n');
      return ok();
    },
  };
  const st = finishStatus(pendingStatus('a'.repeat(40), 'raw-1', 's'), 0, { passed: 3, failed: [], flaky: [] }, [], 'f', 'PC');
  return {
    push, lockLive: () => lockAfterWait && waits.length > 0, readNightly: () => st, waitForPrecheck: () => false,
    waitForPcGate: (sha, maxMs) => {
      waits.push({ sha, maxMs });
      t.v += after ? 9 * MIN : Math.min(maxMs, 60 * MIN);
      if (after) gate(after);
      return after !== undefined;
    },
  };
}
const pushes = (c: string[][]): string[][] => c.filter((x) => x[0] === 'git' && x[1] === 'push');
const blockers = (): string => readPushStatus(dir)?.blockers.join(' ') ?? '';

describe('pushSlot 23 with a pending PC gate', () => {
  it('pending then pass: waits within the 100 min cap, then pushes that sha', () => {
    precheck(); gate('pending');
    const calls: string[][] = [];
    const waits: Wait[] = [];
    pushSlot(mk(calls, waits, 'pass'), '23', NOW);
    expect(waits).toEqual([{ sha: SHA, maxMs: 100 * MIN }]);
    expect(pushes(calls)).toHaveLength(1);
    expect(pushes(calls)[0]?.join(' ')).toContain(`${SHA}:`);
    expect(readPushStatus(dir)).toMatchObject({ pushed: true, slot: '23', sha: SHA });
  });
  it('pending then red: refuses and says why', () => {
    precheck(); gate('pending');
    const calls: string[][] = [];
    pushSlot(mk(calls, [], 'red'), '23', NOW);
    expect(pushes(calls)).toEqual([]);
    expect(blockers()).toContain('state red');
    expect(blockers()).toContain('waited 9 min');
  });
  it('timeout: refuses after the whole cap, in 1 h chunks', () => {
    precheck(); gate('pending');
    const calls: string[][] = [];
    const waits: Wait[] = [];
    pushSlot(mk(calls, waits), '23', NOW);
    expect(waits.map((w) => w.maxMs)).toEqual([100 * MIN, 40 * MIN]);
    expect(pushes(calls)).toEqual([]);
    expect(blockers()).toMatch(/state pending.*waited 100 min/);
  });
  it('the fix loop taking the night during the wait skips', () => {
    precheck(); gate('pending');
    const calls: string[][] = [];
    pushSlot(mk(calls, [], 'pass', true), '23', NOW);
    expect(pushes(calls)).toEqual([]);
    expect(blockers()).toContain('holds the night');
  });
});

interface Queue { submit: number; cancel: number }
function gateDeps(rc: number | undefined, q: Queue): Deps {
  return {
    env: {}, repo: dir, dir, now: () => new Date(NOW), mainSha: () => SHA, prepare: () => undefined, optIn: () => true, newId: () => 'n', out: () => undefined,
    queue: {
      ready: () => Promise.resolve(true), poll: () => Promise.resolve(rc), fetch: () => Promise.resolve(),
      submit: () => { q.submit++; return Promise.resolve('raw-n'); }, cancel: () => { q.cancel++; return Promise.resolve(); },
    },
  };
}
const pending = (): void => { gate('pending', { rawId: 'raw-1', jobId: 'j1', pendingSince: NOW - 9 * MIN }); };

describe('collectPendingGate', () => {
  it.each([[0, 'pass'], [1, 'red'], [124, 'not-run']] as const)('rc %i is collected and recorded as %s with no submit or cancel', async (rc, state) => {
    pending();
    const q = { submit: 0, cancel: 0 };
    expect(await collectPendingGate(gateDeps(rc, q), SHA)).toBe(true);
    expect(readStored(dir).state).toBe(state);
    expect(q).toEqual({ submit: 0, cancel: 0 });
  });
  it('a job still running stays pending', async () => {
    pending();
    expect(await collectPendingGate(gateDeps(undefined, { submit: 0, cancel: 0 }), SHA)).toBe(false);
    expect(readStored(dir).state).toBe('pending');
  });
});

describe('real wiring', () => {
  it('the CLI collects the finished job', async () => {
    pending();
    expect(await main([SHA], () => gateDeps(0, { submit: 0, cancel: 0 }))).toBe(0);
    expect(readStored(dir)).toMatchObject({ state: 'pass', lastGreenSha: SHA });
  });
  it('the wait is wait-until.sh around that CLI, and push-slot wires it in', () => {
    const argv: string[] = [];
    realWaitForPcGate(dir, 60, (cmd, args) => { argv.push([cmd, ...args].join(' ')); return { status: 0 }; })(SHA, 100 * MIN);
    expect(argv).toEqual([`sh tools/ci/wait-until.sh --timeout 6000 --interval 60 -- corepack pnpm exec tsx tools/ci/push-slot-pc-wait.ts ${SHA}`]);
    expect(readFileSync(resolve('tools/ci/push-slot.ts'), 'utf8')).toContain('waitForPcGate: realWaitForPcGate(repo,');
  });
});
