import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { acquireSlot, isPassthrough, MANUAL_FALLBACK, FALLBACK_PASS_LINE, decideWait, main, queuePosition, shouldWaitForLoad, slotCount, waitMessage, type SlotWait } from '../../tools/ci/cpu-slot';
import { acquireLock, lockHolder, makeOwner, releaseLock } from '../../tools/ci/gate-locks';

let root: string;
let t = Date.now();
beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'cpu-slot-')); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

const wait = (over: Partial<SlotWait> = {}): SlotWait => {
  t = Date.now();
  return { root, slots: 1, pollMs: 10, timeoutMs: 1000, load: () => 0, cap: 10, now: () => t, sleep: (ms) => { t += ms; return Promise.resolve(); }, ...over };
};
const node = (code: string): string[] => ['--', process.execPath, '-e', code];

describe('cpu-slot', () => {
  it('slot count parsing', () => {
    expect(slotCount({})).toBe(2);
    expect(slotCount({ TTE_CPU_SLOTS: '0' })).toBe(0);
    expect(slotCount({ TTE_CPU_SLOTS: '1' })).toBe(1);
    expect(slotCount({ TTE_CPU_SLOTS: 'x' })).toBe(2);
  });

  it('with slots=1 a second caller waits until the first releases', async () => {
    expect(await acquireSlot(wait(), 'a')).toBe('cpu-slot-1');
    let polls = 0;
    const second = await acquireSlot(wait({ sleep: () => { if (++polls === 3) releaseLock({ root }, 'cpu-slot-1'); return Promise.resolve(); } }), 'b');
    expect(polls).toBe(3);
    expect(second).toBe('cpu-slot-1');
  });

  it('a waiting caller logs queue position and waited seconds, throttled, and drops its ticket', async () => {
    await acquireSlot(wait(), 'a');
    const lines: string[] = [];
    let polls = 0;
    const got = await acquireSlot(wait({ pollMs: 10_000, timeoutMs: 100_000, logEveryMs: 30_000, log: (m) => lines.push(m),
      sleep: () => { if (++polls === 7) releaseLock({ root }, 'cpu-slot-1'); t += 10_000; return Promise.resolve(); }, now: () => t }), 'b');
    expect(got).toBe('cpu-slot-1');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain('queue position 1 of 1');
    expect(lines[0]).toContain('waited 0s');
    expect(lines[1]).toContain('waited 30s');
    expect(lockHolder({ root }, `cpu-wait-${String(process.pid)}`)).toBeUndefined();
  });

  it('queue position counts live earlier waiters; message names the reason', () => {
    expect(queuePosition(root, process.pid)).toEqual({ pos: 1, total: 0 });
    acquireLock({ root }, `cpu-wait-${String(process.pid)}`, makeOwner('x', 5));
    expect(queuePosition(root, process.pid)).toEqual({ pos: 1, total: 1 });
    expect(waitMessage(2, 3, 61_000, 9, 4)).toContain('load1 9.0 > cap 4.0');
    expect(waitMessage(2, 3, 61_000, 1, 4)).toContain('all slots held');
    expect(waitMessage(2, 3, 61_000, 1, 4)).toContain('waited 61s');
  });

  it('times out (undefined) when the slot stays held', async () => {
    await acquireSlot(wait(), 'a');
    expect(await acquireSlot(wait({ timeoutMs: 50 }), 'b')).toBeUndefined();
  });

  it('two slots allow two holders', async () => {
    expect(await acquireSlot(wait({ slots: 2 }), 'a')).toBe('cpu-slot-1');
    expect(await acquireSlot(wait({ slots: 2 }), 'b')).toBe('cpu-slot-2');
    expect(lockHolder({ root }, 'cpu-slot-2')?.pid).toBe(process.pid);
    expect(acquireLock({ root }, 'cpu-slot-2', makeOwner('c'))).toBe(false);
  });

  it('queue acquire uses the reserved slot when all normal slots are held; non-queue cannot', async () => {
    expect(await acquireSlot(wait({ slots: 2 }), 'a')).toBe('cpu-slot-1');
    expect(await acquireSlot(wait({ slots: 2 }), 'b')).toBe('cpu-slot-2');
    expect(await acquireSlot(wait({ slots: 2, timeoutMs: 50 }), 'builder')).toBeUndefined();
    expect(await acquireSlot(wait({ slots: 2, queue: true }), 'queue')).toBe('cpu-slot-q');
    expect(await acquireSlot(wait({ slots: 2, queue: true, timeoutMs: 50 }), 'queue2')).toBeUndefined();
  });

  it('load guard is pure', () => {
    expect(shouldWaitForLoad(5, 4)).toBe(true);
    expect(shouldWaitForLoad(4, 4)).toBe(false);
    expect(shouldWaitForLoad(99, 0)).toBe(false);
  });

  it('skipLoadWait: load over the cap at start returns undefined without sleeping', async () => {
    let slept = 0;
    const got = await acquireSlot(wait({ cap: 4, load: () => 9, skipLoadWait: true, sleep: () => { slept++; return Promise.resolve(); } }), 'a');
    expect(got).toBeUndefined();
    expect(slept).toBe(0);
  });

  it('waits while load is above cap, then proceeds', async () => {
    const loads = [9, 9, 1];
    const got = await acquireSlot(wait({ cap: 4, load: () => loads.shift() ?? 0 }), 'a');
    expect(got).toBe('cpu-slot-1');
    expect(loads).toEqual([]);
  });

  it('passthrough when slots=0, CI, or a slot is HELD by an ancestor', () => {
    expect(isPassthrough({ TTE_CPU_SLOTS: '0' })).toBe(true);
    expect(isPassthrough({ TTE_CPU_SLOT_HELD: '1' })).toBe(true);
    expect(isPassthrough({ CI: '1' })).toBe(true);
    expect(isPassthrough({ TTE_CPU_SLOT_SKIP: '1' })).toBe(true);
    expect(isPassthrough({})).toBe(false);
  });

  it('main runs the command: slots=0 and HELD never touch the lock root; normal run sets HELD and releases', async () => {
    expect(await main(node('process.exit(3)'), { TTE_CPU_SLOTS: '0', TTE_CPU_LOCK_ROOT: root })).toBe(3);
    expect(await main(node('process.exit(4)'), { TTE_CPU_SLOT_HELD: '1', TTE_CPU_LOCK_ROOT: root })).toBe(4);
    expect(lockHolder({ root }, 'cpu-slot-1')).toBeUndefined();
    const env = { TTE_CPU_LOCK_ROOT: root, TTE_CPU_LOAD_CAP: '100000' };
    expect(await main(node("process.exit(process.env.TTE_CPU_SLOT_HELD === '1' ? 0 : 9)"), env)).toBe(0);
    expect(lockHolder({ root }, 'cpu-slot-1')).toBeUndefined();
  });

  it('decideWait: high load falls back after the short cap, a busy slot waits longer', () => {
    expect(decideWait(30, 21, 10_000)).toBe('wait');
    expect(decideWait(30, 21, 200_000)).toBe('run-manual-fallback');
    expect(decideWait(5, 21, 200_000)).toBe('wait');
    expect(decideWait(5, 21, 31 * 60_000)).toBe('run-manual-fallback');
  });

  it('main runs the manual fallback (not a silent 75) when the wait is over', async () => {
    acquireLock({ root }, 'cpu-slot-1', makeOwner('x'));
    const env = { TTE_CPU_SLOTS: '1', TTE_CPU_LOCK_ROOT: root, TTE_CPU_LOAD_CAP: '100000', TTE_CPU_SLOT_POLL_MS: '5', TTE_CPU_SLOT_TIMEOUT_MS: '30', TTE_CPU_FALLBACK_CMD: process.execPath + ' -e process.exit(7)' };
    expect(await main(node('process.exit(0)'), env)).toBe(7);
  });

  it('main exits 0 and prints the fallback-pass line only when the automatic fallback passes', async () => {
    acquireLock({ root }, 'cpu-slot-1', makeOwner('x'));
    const env = { TTE_CPU_SLOTS: '1', TTE_CPU_LOCK_ROOT: root, TTE_CPU_LOAD_CAP: '100000', TTE_CPU_SLOT_POLL_MS: '5', TTE_CPU_SLOT_TIMEOUT_MS: '30', TTE_CPU_FALLBACK_CMD: process.execPath + ' -e 0' };
    const out: string[] = [];
    const spy = vi.spyOn(process.stdout, 'write').mockImplementation((c) => { out.push(String(c)); return true; });
    try {
      expect(await main(node('process.exit(9)'), env)).toBe(0);
      expect(out.join('')).toContain(FALLBACK_PASS_LINE);
      out.length = 0;
      expect(await main(node('process.exit(9)'), { ...env, TTE_CPU_FALLBACK_CMD: process.execPath + ' -e process.exit(7)' })).toBe(7);
      expect(out.join('')).not.toContain(FALLBACK_PASS_LINE);
    } finally { spy.mockRestore(); }
    expect(FALLBACK_PASS_LINE).toBe('cpu-fallback pass (manual fallback, not gate:commit)');
  });

  it('main exits 75 when every slot is held and no fallback is configured', async () => {
    acquireLock({ root }, 'cpu-slot-1', makeOwner('x'));
    const env = { TTE_CPU_FALLBACK_CMD: '', TTE_CPU_SLOTS: '1', TTE_CPU_LOCK_ROOT: root, TTE_CPU_LOAD_CAP: '100000', TTE_CPU_SLOT_POLL_MS: '5', TTE_CPU_SLOT_TIMEOUT_MS: '30' };
    expect(await main(node('process.exit(0)'), env)).toBe(75);
  });

  it('exit 75 documents the manual fallback', () => {
    expect(MANUAL_FALLBACK).toContain('eslint');
    expect(MANUAL_FALLBACK).toContain('typecheck');
    expect(MANUAL_FALLBACK).toContain('depcruise');
  });
});
