import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CtlError } from '../../tools/gpu-queue/client';
import { EMPTY_STATUS, expireStale } from '../../tools/ci/pc-gate-logic';
import { readStored, statusFile, tick, type Deps, type GateQueue } from '../../tools/ci/pc-gate';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
const scratchRoot = (): string => { mkdirSync(resolve('.scratch'), { recursive: true }); return resolve('.scratch'); };

const at = (h: number, m = 0): Date => new Date(2026, 11, 1, h, m);
let dir: string;
beforeEach(() => { dir = mkdtempSync(join(scratchRoot(), 'pc-gate-ns-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

const deps = (q: GateQueue, now: Date): Deps => {
  let n = 0;
  return { env: {}, repo: dir, dir, now: () => now, mainSha: () => 'main1', prepare: () => undefined, queue: q, optIn: () => true, newId: () => `id${String(++n)}`, out: () => undefined };
};

describe('no stacked job after a submit error', () => {
  it('queue accepted the job, then submit threw: the next tick adopts it, 0 new submits', async () => {
    const accepted: string[] = [];
    let fail = true;
    const q: GateQueue = {
      ready: () => Promise.resolve(true),
      submit: (id) => { accepted.push(id); return fail ? Promise.reject(new CtlError('PC unreachable (ssh failed)', 94)) : Promise.resolve(`raw-${id}`); },
      poll: (r) => (accepted.some((id) => r === `raw-${id}` || r === id) ? Promise.resolve(undefined) : Promise.reject(new CtlError('no such job', 1))),
      fetch: () => Promise.resolve(),
      cancel: () => Promise.resolve(),
    };
    await tick(deps(q, at(12, 5)));
    expect(readStored(dir)).toMatchObject({ state: 'not-run', attemptId: 'id1' });
    fail = false;
    await tick(deps(q, at(12, 10)));
    expect(accepted).toEqual(['id1']);
    expect(readStored(dir)).toMatchObject({ state: 'pending', rawId: 'raw-id1', jobId: 'id1', attemptId: null });
  });
  it('the earlier attempt does not exist: a fresh submit goes out', async () => {
    const accepted: string[] = [];
    let fail = true;
    const q: GateQueue = {
      ready: () => Promise.resolve(true),
      submit: (id) => { if (fail) return Promise.reject(new CtlError('boom', 93)); accepted.push(id); return Promise.resolve(`raw-${id}`); },
      poll: () => Promise.reject(new CtlError('no such job', 1)),
      fetch: () => Promise.resolve(),
      cancel: () => Promise.resolve(),
    };
    await tick(deps(q, at(12, 5)));
    fail = false;
    await tick(deps(q, at(12, 10)));
    expect(accepted).toHaveLength(1);
    expect(readStored(dir)).toMatchObject({ state: 'pending' });
  });
});

describe('slot rollover cancel is not a not-run streak', () => {
  it('expireStale with rollover keeps notRunStreak; without it bumps', () => {
    const prev = { ...EMPTY_STATUS, sha: 's', state: 'pending' as const, lastGreenSha: 'g', notRunStreak: 1 };
    expect(expireStale(prev, at(13), { rollover: true }).notRunStreak).toBe(1);
    expect(expireStale(prev, at(13)).notRunStreak).toBe(2);
  });
  it('tick at rollover cancels the queued job and leaves notRunStreak at 0', async () => {
    const q: GateQueue = {
      ready: () => Promise.resolve(true), submit: () => Promise.resolve('raw-new'), poll: () => Promise.resolve(undefined),
      queued: () => Promise.resolve(true), fetch: () => Promise.resolve(), cancel: () => Promise.resolve(),
    };
    writeFileSync(statusFile(dir), JSON.stringify({ ...EMPTY_STATUS, sha: 'main1', state: 'pending', pendingSince: at(12, 8).getTime(), lastSubmitAt: at(12, 8).getTime(), lastGreenSha: 'g', rawId: 'raw-old', jobId: 'old', failed: [], freeze: { on: false, reason: '' } }));
    await tick(deps(q, at(13, 0)));
    expect(readStored(dir)).toMatchObject({ state: 'pending', rawId: 'raw-new', notRunStreak: 0 });
  });
});
