import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CtlError } from '../../tools/gpu-queue/client';
import { RUNNING_CANCEL_MS, mayCancelPending } from '../../tools/ci/pc-gate-logic';
import { CALL_TIMEOUT_MS, abortAfter } from '../../tools/ci/pc-gate-real';
import { readStored, statusFile, tick, type Deps, type GateQueue } from '../../tools/ci/pc-gate';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'pc-gate-nc-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

const MIN = 60_000;
const NOON = new Date(2026, 10, 27, 12, 0);

/** Pending job on main itself, submitted `ageMin` ago; `queued` says whether it still waits behind others. */
async function run(ageMin: number, queued: boolean): Promise<{ cancelled: string[]; submitted: number }> {
  const cancelled: string[] = [];
  let submitted = 0;
  const q: GateQueue = {
    ready: () => Promise.resolve(true),
    submit: () => { submitted++; return Promise.resolve('raw-new'); },
    poll: () => Promise.resolve(undefined),
    queued: () => Promise.resolve(queued),
    fetch: () => Promise.resolve(),
    cancel: (r) => { cancelled.push(r); return Promise.resolve(); },
  };
  writeFileSync(statusFile(dir), JSON.stringify({ sha: 'aaa1111', state: 'pending', pendingSince: NOON.getTime() - ageMin * MIN, rawId: 'raw-old', jobId: 'oldid', lastGreenSha: 'g', failed: [], freeze: { on: false, reason: '' } }));
  const d: Deps = { env: {}, repo: dir, dir, now: () => NOON, mainSha: () => 'aaa1111', prepare: () => undefined, queue: q, optIn: () => true, newId: () => 'id1', out: () => undefined };
  await tick(d);
  return { cancelled, submitted };
}

describe('pc-gate never cancels a running job', () => {
  it('a running job at 61 min is left alone', async () => {
    expect(await run(61, false)).toEqual({ cancelled: [], submitted: 0 });
    expect(readStored(dir)).toMatchObject({ state: 'pending', rawId: 'raw-old' });
  });
  it('the same job still queued at 61 min is cancelled', async () => {
    expect((await run(61, true)).cancelled).toEqual(['raw-old']);
  });
  it('a running job at 121 min is cancelled', async () => {
    expect((await run(121, false)).cancelled).toEqual(['raw-old']);
  });
  it('mayCancelPending pins the 120 min running limit', () => {
    expect(mayCancelPending(false, RUNNING_CANCEL_MS)).toBe(false);
    expect(mayCancelPending(false, RUNNING_CANCEL_MS + 1)).toBe(true);
    expect(mayCancelPending(true, 0)).toBe(true);
  });
});

describe('per-call PC timeout', () => {
  it('a call that hangs past 60 s is aborted with an unreachable error', async () => {
    vi.useFakeTimers();
    try {
      const p = abortAfter(new Promise<string>(() => undefined), CALL_TIMEOUT_MS);
      const settled = p.then(() => 'ok', (e: unknown) => e);
      await vi.advanceTimersByTimeAsync(CALL_TIMEOUT_MS - 1);
      let done = false;
      void settled.then(() => { done = true; });
      await vi.advanceTimersByTimeAsync(0);
      expect(done).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      const e = await settled;
      expect(e).toBeInstanceOf(CtlError);
      expect((e as CtlError).message).toMatch(/unreachable/);
      expect(CALL_TIMEOUT_MS).toBe(60_000);
    } finally {
      vi.useRealTimers();
    }
  });
  it('a call that settles in time passes through', async () => {
    expect(await abortAfter(Promise.resolve(7), CALL_TIMEOUT_MS)).toBe(7);
  });
});
