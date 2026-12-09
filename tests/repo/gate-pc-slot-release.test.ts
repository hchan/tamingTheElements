import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PC_DOWN_CHECK_MS, PC_POLL_MS, runOnPc, type PcDeps } from '../../tools/ci/gate-pc';
import { SLOT_ENV, releaseCpuSlotFromEnv } from '../../tools/ci/cpu-slot-release';
import { acquireLock, lockHolder, makeOwner } from '../../tools/ci/gate-locks';
import type { GateQueue } from '../../tools/ci/pc-gate';
import { scratchRoot } from './helpers/scratch-root';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(scratchRoot(), 'gate-pc-slot-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

function mk(events: string[], polls: (number | undefined)[]): PcDeps {
  const q = [...polls];
  const queue: GateQueue = {
    ready: () => Promise.resolve(true),
    submit: (id) => { events.push('submit'); return Promise.resolve('raw-' + id); },
    poll: () => { events.push('poll'); return Promise.resolve(q.length > 1 ? q.shift() : q[0]); },
    fetch: () => Promise.resolve(), cancel: () => Promise.resolve(),
  };
  return { queue, prepare: () => undefined, sha: 'abc1234def', dir, newId: () => 'u1', out: () => undefined };
}

describe('gate:fast PC wait', () => {
  it('releases the cpu-slot after submit and before the first poll', async () => {
    const events: string[] = [];
    const d = mk(events, [0]);
    d.beforeWait = () => { events.push('release'); };
    expect(await runOnPc(d)).toBe(0);
    expect(events).toEqual(['submit', 'release', 'poll']);
  });

  it('releases the cpu-slot as soon as the PC is usable, before prepare and submit (they can hang on a flaky PC)', async () => {
    const events: string[] = [];
    const d = mk(events, [0]);
    d.onPcUsable = () => { events.push('usable-release'); };
    d.prepare = () => { events.push('prepare'); };
    expect(await runOnPc(d)).toBe(0);
    expect(events.slice(0, 3)).toEqual(['usable-release', 'prepare', 'submit']);
  });

  it('a down verdict mid-wait cancels the job and ends the wait with the not-run code, not after an hour', async () => {
    const events: string[] = [];
    const d = mk(events, [undefined]);
    let t = 0;
    d.now = () => t;
    d.sleep = (ms) => { t += ms; events.push('sleep'); return Promise.resolve(); };
    d.queue.cancel = () => { events.push('cancel'); return Promise.resolve(); };
    let checks = 0;
    d.down = () => { checks++; return Promise.resolve(checks >= 2 ? { code: 94, line: 'PC down' } : undefined); };
    expect(await runOnPc(d)).toBe(94);
    expect(events).toContain('cancel');
    expect(t).toBeLessThanOrEqual(PC_DOWN_CHECK_MS * 3);
    expect(checks).toBe(2);
  });

  it('polls one at a time, no poll before the interval elapses, interval is 5-15 s', async () => {
    const events: string[] = [];
    const d = mk(events, [undefined, undefined, 0]);
    d.sleep = (ms) => { events.push('sleep ' + String(ms)); return Promise.resolve(); };
    expect(await runOnPc(d)).toBe(0);
    const nap = 'sleep ' + String(PC_POLL_MS);
    expect(events.slice(1)).toEqual(['poll', nap, 'poll', nap, 'poll']);
    expect(PC_POLL_MS).toBeGreaterThanOrEqual(5000);
    expect(PC_POLL_MS).toBeLessThanOrEqual(15000);
  });

  it('releaseCpuSlotFromEnv frees the lock owned by the named pid and is a no-op without env', () => {
    expect(releaseCpuSlotFromEnv({})).toBe(false);
    const owner = { ...makeOwner('x'), pid: process.pid };
    expect(acquireLock({ root: dir }, 'cpu-slot-1', owner)).toBe(true);
    expect(lockHolder({ root: dir }, 'cpu-slot-1')?.pid).toBe(process.pid);
    const env = { [SLOT_ENV.name]: 'cpu-slot-1', [SLOT_ENV.root]: dir, [SLOT_ENV.pid]: String(process.pid) };
    expect(releaseCpuSlotFromEnv(env)).toBe(true);
    expect(lockHolder({ root: dir }, 'cpu-slot-1')).toBeUndefined();
    expect(releaseCpuSlotFromEnv(env)).toBe(true);
  });

  it('releaseCpuSlotFromEnv takes digits-only pids: padded, hex, exponent, signed, fractional and unsafe values are refused', () => {
    const calls: number[] = [];
    const rel = ((_l: unknown, _n: string, pid: number) => { calls.push(pid); }) as unknown as typeof import('../../tools/ci/gate-locks').releaseLock;
    const at = (pid: string) => releaseCpuSlotFromEnv({ [SLOT_ENV.name]: 'cpu-slot-1', [SLOT_ENV.root]: dir, [SLOT_ENV.pid]: pid }, rel);
    for (const bad of [' 12', '12 ', '0x10', '1e3', '+12', '-12', '1.5', '', '0', '99999999999999999999']) expect(at(bad), JSON.stringify(bad)).toBe(false);
    expect(calls).toEqual([]);
    expect(at('4242')).toBe(true);
    expect(calls).toEqual([4242]);
  });
});
