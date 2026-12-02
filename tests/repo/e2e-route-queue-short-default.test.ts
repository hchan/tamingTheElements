import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runRouted, viaQueue, buildSpec, type Deps } from '../../tools/ci/e2e-route';
import { CtlError, type QueueClient } from '../../tools/gpu-queue/client';
import { FAKE, fakeIo, makeDeps, okBody, P, ranOn, sink, UP } from './e2e-route-testkit';
import type { Remote } from '../../tools/ci/pc-remote';

const ENV = { TTE_JOBS_TOKEN: 'tok-secret-1234' }; // no TTE_E2E_VIA_QUEUE: the short lane queues by default (pc-load-t5)
interface FQ extends QueueClient {
  submits: string[];
  waits: string[];
}
const fakeQueue = (o: { rc?: number; dedupe?: boolean; sharedId?: string } = {}): FQ => {
  const q: FQ = {
    submits: [],
    waits: [],
    caps: () => Promise.resolve(true),
    hasCap: (c) => Promise.resolve(c !== 'raw-dedupe' || o.dedupe !== false),
    submitRaw: (lane, id) => {
      q.submits.push(`${lane}:${id}`);
      return Promise.resolve(o.sharedId ?? `raw-${id}`);
    },
    waitRaw: (id) => {
      q.waits.push(id);
      return Promise.resolve(o.rc ?? 0);
    },
    fetchRaw: (_id, dest) => {
      mkdirSync(dest, { recursive: true });
      writeFileSync(join(dest, 'results.json'), '{"stats":{"expected":5,"unexpected":0,"flaky":0,"skipped":0,"duration":2000},"suites":[]}');
      writeFileSync(join(dest, 'status.json'), `{"state":"done","rc":${String(o.rc ?? 0)},"sha":"abcdef0123456789","shaReason":""}`);
      return Promise.resolve();
    },
    cancelRaw: () => Promise.resolve(),
  };
  return q;
};

describe('short e2e goes through the queue by default', () => {
  let root: string;
  let remote: Remote;
  let saved: NodeJS.ProcessEnv;
  beforeEach(() => {
    mkdirSync('.scratch', { recursive: true });
    root = resolve(mkdtempSync(join('.scratch', 'qsd-')));
    mkdirSync(join(root, 'home'));
    saved = { ...process.env };
    process.env['HOME'] = join(root, 'home');
    delete process.env['FAKE_SSH_DOWN'];
    remote = { alias: `qsd-${String(Math.random()).slice(2)}`, distro: 'Ubuntu', ssh: FAKE };
  });
  afterEach(() => {
    process.env = saved;
    rmSync(root, { recursive: true, force: true });
  });
  const run = async (q: FQ | undefined, env: Record<string, string> = ENV) => {
    const io = fakeIo([UP]);
    const err = sink();
    const d: Deps = { ...makeDeps(remote, okBody, sink(), err), ...(q ? { queue: q } : {}) };
    const code = await runRouted(P('run', 'a.spec.ts'), env, root, d, io);
    return { code, io, err };
  };

  it('viaQueue: short is on unless TTE_E2E_VIA_QUEUE=0 (or =1)', () => {
    expect(viaQueue({}, 'short')).toBe(true);
    expect(viaQueue({ TTE_E2E_VIA_QUEUE: '0' }, 'short')).toBe(false);
    expect(viaQueue({ TTE_E2E_VIA_QUEUE: '1' }, 'short')).toBe(false);
    expect(viaQueue({ TTE_E2E_VIA_QUEUE: 'short' }, 'short')).toBe(true);
  });

  it('submits to cpu-short and waits on the queue', async () => {
    const q = fakeQueue();
    const { code, err } = await run(q);
    expect(code).toBe(0);
    expect(q.submits[0]).toMatch(/^cpu-short:/);
    expect(q.waits).toHaveLength(1);
    expect(ranOn(err)).toMatch(/^PC \(queue job raw-.*, short lane, sha \w+( = snapshot of HEAD \w+)?, \d{4}-\d\d-\d\dT\d\d:\d\d[+-]\d\d:\d\d\) -> exit 0/);
  });

  it('two identical runs share one server job', async () => {
    const q = fakeQueue({ sharedId: 'raw-shared-1' });
    const a = await run(q);
    const b = await run(q);
    expect([a.code, b.code]).toEqual([0, 0]);
    expect(q.waits).toEqual(['raw-shared-1', 'raw-shared-1']);
    expect(ranOn(a.err)).toContain('raw-shared-1');
    expect(ranOn(b.err)).toContain('raw-shared-1');
  });

  it('falls back to the direct path when the server lacks raw-dedupe', async () => {
    const q = fakeQueue({ dedupe: false });
    const { code, err } = await run(q);
    expect(q.submits).toEqual([]);
    expect(code).toBe(0);
    expect(ranOn(err)).toMatch(/^PC \(/);
    expect(ranOn(err)).not.toMatch(/queue job/);
  });

  it('falls back to the direct path when raw-e2e is missing', async () => {
    const q = fakeQueue();
    q.caps = () => Promise.resolve(false);
    const { code } = await run(q);
    expect(q.submits).toEqual([]);
    expect(code).toBe(0);
  });

  it('TTE_E2E_VIA_QUEUE=0 and a missing queue client use the direct path', async () => {
    const q = fakeQueue();
    expect((await run(q, { ...ENV, TTE_E2E_VIA_QUEUE: '0' })).code).toBe(0);
    expect((await run(undefined)).code).toBe(0);
    expect(q.submits).toEqual([]);
  });

  it('keeps exit codes: wait error 94, job failure 1, missing token 97', async () => {
    const q = fakeQueue();
    q.waitRaw = () => Promise.reject(new CtlError('PC unreachable (ssh failed)', 94));
    expect((await run(q)).code).toBe(94);
    expect((await run(fakeQueue({ rc: 1 }))).code).toBe(1);
    const r = await run(fakeQueue(), { TTE_JOBS_CONFIG_DIR: join(root, 'none') });
    expect(r.code).toBe(97);
  });

  it('buildSpec carries the snapshot tree so the job key is tree-based', () => {
    const spec = buildSpec(P('run', 'a.spec.ts'), 'id', 'short', { sha: 'abc', bytes: 0, tree: 'tree123' });
    expect(spec.tree).toBe('tree123');
  });
});
