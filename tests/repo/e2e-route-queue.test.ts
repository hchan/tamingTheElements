import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runPc, runQueued, runRouted, type Deps } from '../../tools/ci/e2e-route';
import type { Remote } from '../../tools/ci/pc-remote';
import { CtlError, type QueueClient } from '../../tools/gpu-queue/client';
import { FAKE, fakeIo, makeDeps, okBody, P, ranOn, sink, UP } from './e2e-route-testkit';

describe('runPc against the fake ssh', () => {
  let root: string;
  let saved: NodeJS.ProcessEnv;
  let remote: Remote;
  beforeEach(() => {
    mkdirSync('.scratch', { recursive: true });
    root = resolve(mkdtempSync(join('.scratch', 'r3-')));
    mkdirSync(join(root, 'home'));
    saved = { ...process.env };
    process.env['HOME'] = join(root, 'home');
    delete process.env['FAKE_SSH_DOWN'];
    remote = { alias: `r3-${String(Math.random()).slice(2)}`, distro: 'Ubuntu', ssh: FAKE };
  });
  afterEach(() => {
    process.env = saved;
    rmSync(root, { recursive: true, force: true });
  });

  const deps = (body: string, out = sink(), err = sink()): Deps => makeDeps(remote, body, out, err);

  describe('runRouted (decide loop)', () => {
    describe('queue path (TTE_E2E_VIA_QUEUE=1)', () => {
      const ENV = { TTE_E2E_VIA_QUEUE: '1', TTE_JOBS_TOKEN: 'tok-secret-1234' };
      interface FQ extends QueueClient {
        submits: string[];
        cancels: string[];
        ahead?: (rawId: string) => Promise<number>;
      }
      const fakeQueue = (o: { caps?: boolean; rc?: number; waitThrows?: number; fetchFails?: boolean } = {}): FQ => {
        const q: FQ = {
          submits: [],
          cancels: [],
          caps: () => Promise.resolve(o.caps ?? true),
          submitRaw: (lane, id) => {
            q.submits.push(`${lane}:${id}`);
            return Promise.resolve(`raw-${id}`);
          },
          waitRaw: () => (o.waitThrows ? Promise.reject(new CtlError('PC unreachable (ssh failed)', o.waitThrows)) : Promise.resolve(o.rc ?? 0)),
          fetchRaw: (_id, dest) => {
            if (o.fetchFails) return Promise.reject(new CtlError('could not unpack the results', 1));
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
      const run = async (args: string[], q: FQ, env: Record<string, string> = ENV, d0: Partial<Deps> = {}) => {
        const io = fakeIo([UP]);
        const err = sink();
        const out = sink();
        const code = await runRouted(P(...args), env, root, { ...deps(okBody, out, err), queue: q, ...d0 }, io);
        return { code, io, err, out };
      };

      it('opt-out (=0) with --full: the old path, the queue is never touched', async () => {
        const q = fakeQueue();
        const { code, io } = await run(['run', '--full'], q, { TTE_E2E_VIA_QUEUE: '0' });
        expect(code).toBe(0);
        expect(q.submits).toEqual([]);
        expect(io.noted).toEqual([0]);
      });

      it('flag on but a short run: the old path', async () => {
        const q = fakeQueue();
        const { code, io } = await run(['run', 'a.spec.ts'], q);
        expect(code).toBe(0);
        expect(q.submits).toEqual([]);
        expect(io.noted).toEqual([0]);
      });

      it('flag on, full run: one cpu-full submit, no probe, no Mac, grep-able last line, report printed', async () => {
        const q = fakeQueue();
        let probes = 0;
        const io = fakeIo([UP]);
        io.probe = () => {
          probes++;
          return Promise.resolve(UP);
        };
        const err = sink();
        const out = sink();
        expect(await runRouted(P('run', '--full'), ENV, root, { ...deps(okBody, out, err), queue: q }, io)).toBe(0);
        expect(q.submits).toHaveLength(1);
        expect(q.submits[0]).toMatch(/^cpu-full:\d{8}-\d{6}-full-[0-9a-f]{6}$/);
        expect(probes).toBe(0);
        expect(io.macRuns).toEqual([]);
        expect(ranOn(err)).toMatch(/^PC \(queue job raw-\d{8}-\d{6}-full-[0-9a-f]{6}, full lane, sha \w+( = snapshot of HEAD \w+)?, \d{4}-\d\d-\d\dT\d\d:\d\d[+-]\d\d:\d\d\)( \[.*\])? -> exit 0$/);
        expect(out.text()).toMatch(/5 passed, 0 failed, 0 skipped, 2s \(queue 3s\)/);
        expect(`${out.text()}${err.text()}`).not.toContain('tok-secret');
      });

      it('a count over 150 tests picks the full lane and the queue', async () => {
        const q = fakeQueue();
        await run(['run'], q, ENV, { count: () => 200 });
        expect(q.submits).toHaveLength(1);
      });

      it.each([1, 92, 95, 96, 98, 99, 124, 143, 93])('job rc %i is final: one submit, never the Mac (even with TTE_ALLOW_MAC_E2E=1)', async (rc) => {
        const q = fakeQueue({ rc });
        const { code, io } = await run(['run', '--full'], q, { ...ENV, TTE_ALLOW_MAC_E2E: '1' });
        expect(code).toBe(rc);
        expect(q.submits).toHaveLength(1);
        expect(io.macRuns).toEqual([]);
      });

      it('wait failing with ssh down gives 94 and no Mac run', async () => {
        const q = fakeQueue({ waitThrows: 94 });
        const { code, io } = await run(['run', '--full'], q);
        expect(code).toBe(94);
        expect(q.submits).toHaveLength(1);
        expect(io.macRuns).toEqual([]);
      });

      it('failures before anything runs: 94 caps ssh failure, 97 no token, 2 over the cap; no Mac, no submit', async () => {
        const bundle = (_c: string, _i: string, o: { outDir: string }): { sha: string; bytes: number } => {
          writeFileSync(join(o.outDir, 'src.bundle'), Buffer.alloc(2 * 1048576));
          return { sha: 'abcdef0123456789', bytes: 0 };
        };
        const cases: [Record<string, string>, FQ, Partial<Deps>, number][] = [
          [ENV, fakeQueue({ caps: false }), {}, 94],
          [{ TTE_E2E_VIA_QUEUE: '1', TTE_JOBS_CONFIG_DIR: join(root, 'no-config') }, fakeQueue(), {}, 97],
          [ENV, fakeQueue(), { rawCapMb: 1, plan: bundle }, 2],
        ];
        for (const [env, q, d0, want] of cases) {
          const { code, io } = await run(['run', '--full'], q, { ...env, TTE_ALLOW_MAC_E2E: '1' }, d0);
          expect(code).toBe(want);
          expect(q.submits).toEqual([]);
          expect(io.macRuns).toEqual([]);
        }
      });

      it('fetch failure: after rc 0 it is 3, after rc 1 the rc stands', async () => {
        expect((await run(['run', '--full'], fakeQueue({ fetchFails: true, rc: 0 }))).code).toBe(3);
        expect((await run(['run', '--full'], fakeQueue({ fetchFails: true, rc: 1 }))).code).toBe(1);
      });

      it('abort cancels the raw job once and returns 130', async () => {
        const q = fakeQueue();
        q.waitRaw = () => new Promise<number>(() => undefined);
        const ctl = new AbortController();
        const err = sink();
        const pr = runRouted(P('run', '--full'), ENV, root, { ...deps(okBody, sink(), err), queue: q }, fakeIo([UP]), ctl.signal);
        await vi.waitFor(() => {
          expect(q.submits).toHaveLength(1);
        });
        ctl.abort();
        expect(await pr).toBe(130);
        expect(q.cancels).toEqual([expect.stringMatching(/^raw-\d{8}-\d{6}-full-/)]);
      });

      it('stopping a follower that only attached leaves the job running', async () => {
        const q = fakeQueue();
        q.waitRaw = () => new Promise<number>(() => undefined);
        const ctl = new AbortController();
        const err = sink();
        const id = 'raw-20261229-151058-full-231473';
        const pr = runPc(P('run', '--pc-attach', id), ENV, root, { ...deps(okBody, sink(), err), queue: q }, ctl.signal);
        ctl.abort();
        expect(await pr).toBe(130);
        expect(q.cancels).toEqual([]);
        expect(err.text()).toContain(`stopped following ${id}; it goes on running`);
      });

      it('abort with a failing cancel prints the --pc-cancel hint and still gives 130', async () => {
        const q = fakeQueue();
        q.waitRaw = () => new Promise<number>(() => undefined);
        q.cancelRaw = () => Promise.reject(new CtlError('nope', 77));
        const ctl = new AbortController();
        const err = sink();
        const pr = runRouted(P('run', '--full'), ENV, root, { ...deps(okBody, sink(), err), queue: q }, fakeIo([UP]), ctl.signal);
        await vi.waitFor(() => {
          expect(q.submits).toHaveLength(1);
        });
        ctl.abort();
        expect(await pr).toBe(130);
        expect(err.text()).toMatch(/--pc-cancel raw-\d{8}-\d{6}-full-/);
      });

      it('--pc-detach prints the hint and returns 0 without waiting', async () => {
        const q = fakeQueue();
        let waited = false;
        q.waitRaw = () => {
          waited = true;
          return Promise.resolve(0);
        };
        const { code, out } = await run(['run', '--full', '--pc-detach'], q);
        expect(code).toBe(0);
        expect(waited).toBe(false);
        expect(q.submits).toHaveLength(1);
        expect(out.text()).toMatch(/detached: .*--pc-attach raw-\d{8}-\d{6}-full-[0-9a-f]{6} \| --pc-cancel raw-/);
      });

      it('--pc-attach raw-<id> waits for and fetches that id; --pc-cancel raw-<id> cancels it', async () => {
        const q = fakeQueue({ rc: 1 });
        const fetched: string[] = [];
        const f = q.fetchRaw.bind(q);
        q.fetchRaw = (id, dest) => {
          fetched.push(id);
          return f(id, dest);
        };
        const out = sink();
        const err = sink();
        const d = { ...deps(okBody, out, err), queue: q };
        expect(await runPc(P('run', '--pc-attach', 'raw-20261119-101010-full-abc123'), ENV, root, d)).toBe(1);
        expect(fetched).toEqual(['raw-20261119-101010-full-abc123']);
        expect(await runPc(P('run', '--pc-cancel', 'raw-20261119-101010-full-abc123'), ENV, root, d)).toBe(0);
        expect(q.cancels).toEqual(['raw-20261119-101010-full-abc123']);
        expect(`${out.text()}${err.text()}`).not.toContain('tok-secret');
      });

      it('a failed queue-depth query is unknown, not clear: stderr is written and the job is cancelled as busy', async () => {
        const q = fakeQueue();
        q.ahead = () => Promise.reject(new Error('depth query broke'));
        const err = sink();
        const d = { ...deps(okBody, sink(), err), queue: q };
        const slept: number[] = [];
        await expect(
          runQueued(P('run', 'a.spec.ts'), ENV, root, d, {}, undefined, { lane: 'short', maxWaitSec: 60, pollSec: 30, sleep: (s) => { slept.push(s); return Promise.resolve(); } }),
        ).rejects.toThrow(/queue busy/);
        expect(q.cancels).toHaveLength(1);
        expect(slept).toEqual([30, 30]);
        expect(err.text()).toContain('depth query broke');
      });

      it('an abandoned queue wait prints position lines and one machine-readable e2e owed line', async () => {
        const q = fakeQueue();
        q.ahead = () => Promise.resolve(3);
        const err = sink();
        const d = { ...deps(okBody, sink(), err), queue: q };
        await expect(
          runQueued(P('run', 'a.spec.ts', 'b.spec.ts'), ENV, root, d, {}, undefined, { lane: 'short', maxWaitSec: 60, pollSec: 30, sleep: () => Promise.resolve() }),
        ).rejects.toThrow(/queue busy/);
        expect(err.text()).toMatch(/PC queue: 3 job\(s\) ahead of raw-\S+ \(position 4\), waited 30 s of 60 s, ETA about 15 min \(estimate/);
        const lines = err.text().split('\n').filter((l) => l.startsWith('e2e owed:'));
        expect(lines).toHaveLength(1);
        expect(lines[0]).toMatch(/^e2e owed: reason=queue-busy job=raw-\S+ sha=[0-9a-f]{7} ahead=3 waited=60s specs=a\.spec\.ts b\.spec\.ts$/);
      });

      it('short lane, PC only, still queued past the bound: exit 95 "busy, owed", job cancelled, no Mac run', async () => {
        const q = fakeQueue();
        q.ahead = () => Promise.resolve(4);
        const { code, io, err } = await run(['run', 'a.spec.ts'], q, { ...ENV, TTE_E2E_VIA_QUEUE: 'short', TTE_E2E_SHORT_BUSY_WAIT_SEC: '60' });
        expect(code).toBe(95);
        expect(q.cancels).toHaveLength(1);
        expect(io.macRuns).toEqual([]);
        expect(err.text()).toMatch(/e2e busy, owed: short lane still queued after 60 s/);
        expect(err.text()).toContain('e2e owed: reason=queue-busy');
      });

      it('a router cancelled while queued prints the e2e owed line and still exits 130', async () => {
        const q = fakeQueue();
        q.waitRaw = () => new Promise<number>(() => undefined);
        const err = sink();
        const ctl = new AbortController();
        const d = { ...deps(okBody, sink(), err), queue: q };
        const pr = runQueued(P('run', 'a.spec.ts'), ENV, root, d, {}, ctl.signal, {});
        await vi.waitFor(() => { expect(err.text()).toContain('queued raw-'); });
        ctl.abort();
        expect(await pr).toBe(130);
        expect(err.text()).toMatch(/^e2e owed: reason=cancelled job=raw-\S+ sha=[0-9a-f]{7} ahead=unknown waited=0s specs=a\.spec\.ts$/m);
      });

      it('--headed with the flag is a usage error before any queue call', async () => {
        const q = fakeQueue();
        const { code } = await run(['run', '--full', '--', '--headed'], q);
        expect(code).toBe(2);
        expect(q.submits).toEqual([]);
      });
    });
  });
});
