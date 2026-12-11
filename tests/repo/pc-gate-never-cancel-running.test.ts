import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { unknownStateMessage } from '../../tools/gpu-queue/client-pure';
import { CtlError } from '../../tools/gpu-queue/client';
import { RUNNING_CANCEL_MS, mayCancelPending } from '../../tools/ci/pc-gate-logic';
import { CALL_TIMEOUT_MS, abortAfter } from '../../tools/ci/pc-gate-real';
import { readStored, statusFile, tick, type Deps, type GateQueue } from '../../tools/ci/pc-gate';
import { scratchRoot } from './helpers/scratch-root';

/** Fixture root under .scratch (repo rule: no OS temp dir). */

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(scratchRoot(), 'pc-gate-nc-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

const MIN = 60_000;
const NOON = new Date(2026, 10, 27, 12, 0);

/** Pending job on main itself, submitted `ageMin` ago; `queued` says whether it still waits behind others. */
async function run(ageMin: number, queued: boolean, server?: 'queued' | 'running' | 'final' | 'missing', runningSince?: number, pollError?: string): Promise<{ cancelled: string[]; submitted: number }> {
  const cancelled: string[] = [];
  let submitted = 0;
  const q: GateQueue = {
    ready: () => Promise.resolve(true),
    submit: () => { submitted++; return Promise.resolve('raw-new'); },
    poll: () => (pollError ? Promise.reject(new Error(pollError)) : Promise.resolve(undefined)),
    queued: () => Promise.resolve(queued),
    ...(server ? { state: () => Promise.resolve(server) } : {}),
    fetch: () => Promise.resolve(),
    cancel: (r) => { cancelled.push(r); return Promise.resolve(); },
  };
  writeFileSync(statusFile(dir), JSON.stringify({ sha: 'aaa1111', state: 'pending', pendingSince: NOON.getTime() - ageMin * MIN, ...(runningSince === undefined ? {} : { runningSince: NOON.getTime() - runningSince * MIN }), rawId: 'raw-old', jobId: 'oldid', lastGreenSha: 'g', failed: [], freeze: { on: false, reason: '' } }));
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
  it('server says running after 70 min queued: left alone, cap counts from the start (the 2026-12-01 hung job)', async () => {
    expect(await run(70, true, 'running')).toEqual({ cancelled: [], submitted: 0 });
    expect(readStored(dir)).toMatchObject({ state: 'pending', rawId: 'raw-old', runningSince: NOON.getTime() });
  });
  it('server running for over 45 min since its start is cancelled; under 45 is not', async () => {
    expect((await run(200, false, 'running', 44)).cancelled).toEqual([]);
    expect((await run(200, false, 'running', 46)).cancelled).toEqual(['raw-old']);
  });
  it('server queued is cancelled; server missing is recorded not-run without a cancel', async () => {
    expect((await run(61, false, 'queued')).cancelled).toEqual(['raw-old']);
    const r = await run(61, true, 'missing');
    expect(r.cancelled).toEqual([]);
    expect(r.submitted).toBe(1);
  });
  it('without a server state, a job submitted 121 min ago is not cancelled on its first running sighting', async () => {
    expect((await run(121, false)).cancelled).toEqual([]);
  });
  it('a lost (unknown-state) poll error is recorded not-run and the tick resubmits on main; other poll errors keep it pending', async () => {
    const r = await run(200, false, undefined, undefined, unknownStateMessage('raw-old', 'unknown'));
    expect(r).toEqual({ cancelled: [], submitted: 1 });
    expect(readStored(dir)).toMatchObject({ state: 'pending', rawId: 'raw-new' });
    expect(await run(200, false, undefined, undefined, 'ssh timeout')).toEqual({ cancelled: [], submitted: 0 });
    expect(readStored(dir)).toMatchObject({ state: 'pending', rawId: 'raw-old' });
  });
  it('mayCancelPending pins the 45 min running limit', () => {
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
