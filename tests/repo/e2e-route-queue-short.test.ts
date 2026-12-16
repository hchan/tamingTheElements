import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runRouted, viaQueue, type Deps } from '../../tools/ci/e2e-route';
import { CtlError, type QueueClient } from '../../tools/gpu-queue/client';
import { fakeIo, makeDeps, okBody, P, ranOn, sink, UP } from './e2e-route-testkit';
import type { Remote } from '../../tools/ci/pc-remote';

const ENV = { TTE_E2E_VIA_QUEUE: 'short', TTE_JOBS_TOKEN: 'tok-secret-1234', TTE_E2E_FALLBACK: 'mac', TTE_ALLOW_MAC_E2E: '1' }; // these tests cover the Mac fallback; the router default is wait
interface FQ extends QueueClient {
  submits: string[];
  cancels: string[];
  ahead(rawId: string): Promise<number>;
}
const fakeQueue = (o: { ahead?: number[]; rc?: number } = {}): FQ => {
  const aheads = [...(o.ahead ?? [0])];
  const q: FQ = {
    submits: [],
    cancels: [],
    caps: () => Promise.resolve(true),
    submitRaw: (lane, id) => {
      q.submits.push(`${lane}:${id}`);
      return Promise.resolve(`raw-${id}`);
    },
    ahead: () => Promise.resolve(aheads.length > 1 ? (aheads.shift() as number) : (aheads[0] ?? 0)),
    waitRaw: () => Promise.resolve(o.rc ?? 0),
    fetchRaw: (_id, dest) => {
      mkdirSync(dest, { recursive: true });
      writeFileSync(join(dest, 'results.json'), '{"stats":{"expected":5,"unexpected":0,"flaky":0,"skipped":0,"duration":2000},"suites":[]}');
      writeFileSync(join(dest, 'status.json'), `{"state":"done","rc":${String(o.rc ?? 0)},"queueSec":3,"sha":"abcdef0123456789","shaReason":""}`);
      return Promise.resolve();
    },
    cancelRaw: (id) => {
      q.cancels.push(id);
      return Promise.resolve();
    },
  };
  return q;
};

describe('queue short lane (TTE_E2E_VIA_QUEUE=short)', () => {
  let root: string;
  let remote: Remote;
  beforeEach(() => {
    mkdirSync('.scratch', { recursive: true });
    root = resolve(mkdtempSync(join('.scratch', 'qs-')));
    remote = { alias: 'qs-alias', distro: 'Ubuntu', ssh: 'false' };
  });
  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  const run = async (args: string[], q: FQ, env: Record<string, string> = ENV) => {
    const io = fakeIo([UP]);
    const err = sink();
    const d: Deps = { ...makeDeps(remote, okBody, sink(), err), queue: q };
    const code = await runRouted(P(...args), env, root, d, io);
    return { code, io, err };
  };

  it('viaQueue: =short covers only the short lane; =1 only the full lane; default is on', () => {
    expect(viaQueue({ TTE_E2E_VIA_QUEUE: 'short' }, 'short')).toBe(true);
    expect(viaQueue({ TTE_E2E_VIA_QUEUE: 'short' }, 'full')).toBe(false);
    expect(viaQueue({ TTE_E2E_VIA_QUEUE: '1' }, 'short')).toBe(false);
    expect(viaQueue({}, 'short')).toBe(true);
  });

  it('free lane: runs in cpu-short on the PC, no Mac', async () => {
    const q = fakeQueue({ ahead: [0] });
    const { code, io, err } = await run(['run', 'a.spec.ts'], q);
    expect(code).toBe(0);
    expect(q.submits).toHaveLength(1);
    expect(q.submits[0]).toMatch(/^cpu-short:/);
    expect(io.macRuns).toEqual([]);
    expect(ranOn(err)).toMatch(/^PC \(queue job raw-.*, short lane, sha \w+( = snapshot of HEAD \w+)?, \d{4}-\d\d-\d\dT\d\d:\d\d[+-]\d\d:\d\d\) -> exit 0/);
  });

  it('busy past the limit: cancels only our job and falls back to the Mac', async () => {
    const q = fakeQueue({ ahead: [2] });
    const { code, io, err } = await run(['run', 'a.spec.ts'], q, { ...ENV, TTE_PC_BUSY_WAIT_SEC: '60' });
    expect(code).toBe(0);
    expect(q.cancels).toHaveLength(1);
    expect(q.cancels[0]).toBe(`raw-${q.submits[0]?.split(':')[1] ?? ''}`);
    expect(io.macRuns).toHaveLength(1);
    expect(io.macRuns[0]).toMatch(/PC busy/);
    expect(err.text()).toMatch(/queue busy: cancelled raw-/);
    expect(ranOn(err)).toMatch(/^Mac \(fallback: PC busy/);
  });

  it('busy that clears inside the limit: stays on the PC', async () => {
    const q = fakeQueue({ ahead: [1, 1, 0] });
    const { code, io } = await run(['run', 'a.spec.ts'], q, { ...ENV, TTE_PC_BUSY_WAIT_SEC: '600' });
    expect(code).toBe(0);
    expect(q.cancels).toEqual([]);
    expect(io.macRuns).toEqual([]);
    expect(io.slept.length).toBeGreaterThan(0);
  });

  it('--pc and --pc-detach never fall back', async () => {
    const q = fakeQueue({ ahead: [3, 3, 0] });
    const { code, io } = await run(['run', '--pc', 'a.spec.ts'], q, { ...ENV, TTE_PC_BUSY_WAIT_SEC: '1', TTE_E2E_SHORT_BUSY_WAIT_SEC: '600' });
    expect(code).toBe(0);
    expect(q.cancels).toEqual([]);
    expect(io.macRuns).toEqual([]);
    const q2 = fakeQueue({ ahead: [3, 3, 0] });
    const r2 = await run(['run', '--pc-detach', 'a.spec.ts'], q2, { ...ENV, TTE_PC_BUSY_WAIT_SEC: '1', TTE_E2E_SHORT_BUSY_WAIT_SEC: '600' });
    expect(r2.code).toBe(0);
    expect(q2.cancels).toEqual([]);
    expect(r2.io.macRuns).toEqual([]);
  });

  it('policy fail: waits in the queue, no Mac', async () => {
    const q = fakeQueue({ ahead: [3, 3, 0] });
    const { io } = await run(['run', 'a.spec.ts'], q, { ...ENV, TTE_E2E_FALLBACK: 'fail', TTE_PC_BUSY_WAIT_SEC: '1', TTE_E2E_SHORT_BUSY_WAIT_SEC: '600' });
    expect(q.cancels).toEqual([]);
    expect(io.macRuns).toEqual([]);
    expect(io.slept.length).toBeGreaterThan(0);
  });

  it('no Mac fallback: busy past TTE_E2E_SHORT_BUSY_WAIT_SEC cancels our job and exits 95, no Mac', async () => {
    const q = fakeQueue({ ahead: [3] });
    const { code, io, err } = await run(['run', 'a.spec.ts'], q, { ...ENV, TTE_E2E_FALLBACK: 'fail', TTE_E2E_SHORT_BUSY_WAIT_SEC: '60' });
    expect(code).toBe(95);
    expect(q.cancels).toHaveLength(1);
    expect(io.macRuns).toEqual([]);
    expect(err.text()).toMatch(/e2e busy, owed/);
  });

  it('missing token maps to exit 97 (PC needs setup); 95 is not produced', async () => {
    const q = fakeQueue();
    const { code, err } = await run(['run', 'a.spec.ts'], q, { TTE_E2E_VIA_QUEUE: 'short', TTE_JOBS_CONFIG_DIR: join(root, 'no-config') });
    expect(code).toBe(97);
    expect(q.submits).toEqual([]);
    expect(ranOn(err)).toMatch(/nowhere/);
  });

  it('a queue wait error keeps its code and never runs the Mac', async () => {
    const q = fakeQueue();
    q.waitRaw = () => Promise.reject(new CtlError('PC unreachable (ssh failed)', 94));
    const { code, io } = await run(['run', 'a.spec.ts'], q);
    expect(code).toBe(94);
    expect(io.macRuns).toEqual([]);
  });
});
