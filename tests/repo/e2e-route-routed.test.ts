import { mkdirSync, mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runRouted as runRoutedPolicy, type Deps } from '../../tools/ci/e2e-route';
import type { Remote } from '../../tools/ci/pc-remote';
import type { PcView } from '../../tools/ci/pc-decide';
import { BUSY, DOWN, FAKE, failBody, fakeIo, makeDeps, okBody, okNoShaBody, okShaBody, P, ranOn, readdirIds, sink, UP } from './e2e-route-testkit';

/** These tests cover the Mac fallback path; the router default is `wait` (owner 2026-11-30), so they ask for `mac` unless a test sets its own policy. */
const runRouted: typeof runRoutedPolicy = (p, env, ...rest) => runRoutedPolicy(p, { TTE_E2E_FALLBACK: 'mac', ...env }, ...rest);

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
    it('PC up and green: runs on the PC, never the Mac, final line names the job', async () => {
      const io = fakeIo([UP]);
      const err = sink();
      expect(await runRouted(P('smoke'), {}, root, deps(okShaBody, sink(), err), io)).toBe(0);
      expect(io.macRuns).toEqual([]);
      expect(io.noted).toEqual([0]);
      expect(ranOn(err)).not.toMatch(/sha unknown/);
      expect(ranOn(err)).toMatch(/^PC \(job \d{8}-\d{6}-short-[0-9a-f]{6}, short lane, sha \w+, \d{4}-\d\d-\d\dT\d\d:\d\d[+-]\d\d:\d\d\) -> exit 0$/);
    });

    it('PC green but status.json carries no sha: exit 99 (not proof), `sha unknown` in the ran-on line (the regression okShaBody guards)', async () => {
      const body = `${okNoShaBody}\necho '{"state":"done","rc":0,"result":"ok","queueSec":4}' > out/status.json`;
      const err = sink();
      expect(await runRouted(P('smoke'), {}, root, deps(body, sink(), err), fakeIo([UP]))).toBe(99);
      expect(ranOn(err)).toMatch(/sha unknown.*-> exit 99$/);
    });

    it('explicit spec files (<= 150 tests) stay in the short lane even when it is busy and the full lane idle', async () => {
      const spill: PcView = { state: 'up', lanes: { short: 'busy', full: 'idle', unit: 'idle' }, gpuJobs: 0, young: false };
      const err = sink();
      await runRouted(P('run', '--', 'tests/e2e/idle-motif.spec.ts'), { TTE_E2E_VIA_QUEUE: '0' }, root, deps(okBody, sink(), err), fakeIo([spill]));
      expect(ranOn(err)).toMatch(/short lane/);
    });

    it('a run without spec files may still spill a busy short lane to an idle full lane', async () => {
      const spill: PcView = { state: 'up', lanes: { short: 'busy', full: 'idle', unit: 'idle' }, gpuJobs: 0, young: false };
      const err = sink();
      await runRouted(P('run'), { TTE_E2E_VIA_QUEUE: '0' }, root, deps(okBody, sink(), err), fakeIo([spill]));
      expect(ranOn(err)).toMatch(/full lane/);
    });

    it('never the Mac after PC exit 1 (failing tests are a result)', async () => {
      const io = fakeIo([UP]);
      expect(await runRouted(P('run'), {}, root, deps(failBody(1)), io)).toBe(1);
      expect(io.macRuns).toEqual([]);
    });

    it('PC down: a short run exits 94, no Mac, without touching ssh', async () => {
      const calls = join(root, 'calls');
      process.env['FAKE_SSH_CALLS'] = calls;
      const io = fakeIo([DOWN], [0]);
      const err = sink();
      expect(await runRouted(P('smoke'), {}, root, deps(okBody, sink(), err), io)).toBe(94);
      expect(io.macRuns).toEqual([]);
      expect(existsSync(calls)).toBe(false);
      expect(ranOn(err)).toBe('nowhere -> exit 94');
    });

    it('PC down: --pc, --pc-detach, --full and fallback=fail never reach the Mac (exit 94)', async () => {
      for (const args of [['run', '--pc'], ['run', '--pc', '--pc-detach'], ['run', '--full'], ['run', '--pc-fallback', 'fail']]) {
        const io = fakeIo([DOWN]);
        expect(await runRouted(P(...args), { TTE_E2E_VIA_QUEUE: '0' }, root, deps(okBody), io)).toBe(94);
        expect(io.macRuns).toEqual([]);
      }
      const io = fakeIo([DOWN]);
      expect(await runRouted(P('run'), { TTE_E2E_FALLBACK: 'fail' }, root, deps(okBody), io)).toBe(94);
      expect(io.macRuns).toEqual([]);
    });

    it('TTE_ALLOW_MAC_E2E=1 lifts the short-only limit', async () => {
      const io = fakeIo([DOWN]);
      expect(await runRouted(P('run', '--full'), { TTE_ALLOW_MAC_E2E: '1', TTE_E2E_VIA_QUEUE: '0' }, root, deps(okBody), io)).toBe(0);
      expect(io.macRuns).toHaveLength(1);
    });

    const busyDeps = (waits: (number | undefined)[]): Deps => {
      const d = deps(`echo busy > out/output.log\necho '{"state":"done","rc":95,"result":"error"}' > status.json\nexit 95`);
      const render = d.render;
      d.render = (spec) => {
        waits.push(spec.waitSec);
        return render(spec);
      };
      return d;
    };

    it('PC lock busy (exit 95): falls back to the Mac; the job waited only the busy cap for the lock', async () => {
      const waits: (number | undefined)[] = [];
      const io = fakeIo([UP], [0]);
      expect(await runRouted(P('run'), { TTE_ALLOW_MAC_E2E: '1' }, root, busyDeps(waits), io)).toBe(0);
      expect(waits).toEqual([600]);
      expect(io.noted).toEqual([95]);
      expect(io.macRuns[0]).toContain('exit 95');
    });

    it('a run that cannot fall back keeps the lane wait and reports 95', async () => {
      const waits: (number | undefined)[] = [];
      const io = fakeIo([UP]);
      expect(await runRouted(P('run', '--pc'), {}, root, busyDeps(waits), io)).toBe(95);
      expect(waits).toEqual([undefined]);
      expect(io.macRuns).toEqual([]);
    });

    it('unreachable at submit (exit 94 after an up probe) is 94, never the Mac, even with policy mac', async () => {
      process.env['FAKE_SSH_DOWN'] = '1';
      const io = fakeIo([UP, DOWN], [0]);
      expect(await runRouted(P('run'), { TTE_E2E_FALLBACK: 'mac' }, root, deps(okBody), io)).toBe(94);
      expect(io.macRuns).toEqual([]);
    });

    it('a lost job (93) is retried once on the PC, then goes to the Mac', async () => {
      process.env['TTE_LOST_POLLS'] = '3';
      const io = fakeIo([UP], [0]);
      expect(await runRouted(P('run'), { TTE_ALLOW_MAC_E2E: '1' }, root, deps('exit 0'), io)).toBe(0);
      expect(io.noted).toEqual([93, 93]);
      expect(io.macRuns).toHaveLength(1);
    });

    it('busy PC: waits, then runs on the PC once it is up', async () => {
      const io = fakeIo([BUSY, UP]);
      expect(await runRouted(P('run'), {}, root, deps(okBody), io)).toBe(0);
      expect(io.slept).toEqual([30]);
      expect(io.macRuns).toEqual([]);
    });

    const rcBody = (rc: number): string => `echo x > out/output.log\necho '{"state":"done","rc":${String(rc)}}' > status.json\nexit ${String(rc)}`;

    it('a job that died of memory (rc 93, state done) is final: exit 93, no Mac run', async () => {
      const io = fakeIo([UP], [0]);
      expect(await runRouted(P('run'), {}, root, deps(rcBody(93)), io)).toBe(93);
      expect(io.noted).toEqual([93]);
      expect(io.macRuns).toEqual([]);
    });

    it('frames stall (96) goes to the Mac', async () => {
      const io = fakeIo([UP], [0]);
      expect(await runRouted(P('run'), { TTE_ALLOW_MAC_E2E: '1' }, root, deps(rcBody(96)), io)).toBe(0);
      expect(io.noted).toEqual([96]);
      expect(io.macRuns[0]).toContain('frames');
    });

    it('a failed result fetch (exit 3) is final', async () => {
      const io = fakeIo([UP], [0]);
      const body = `${okBody}\nrm -rf out\necho x > out`;
      expect(await runRouted(P('run'), {}, root, deps(body), io)).toBe(3);
      expect(io.noted).toEqual([3]);
      expect(io.macRuns).toEqual([]);
    });

    it('ssh given up (255) reattaches once to the same job and submits nothing new', async () => {
      // Wrapper: the first two follow calls fail with 255 (budget 0 then gives up), later ones pass through.
      const count = join(root, 'follows');
      const wrap = join(root, 'ssh-wrap.sh');
      writeFileSync(wrap, `#!/bin/bash\nif [[ " $* " == *" follow "* ]]; then echo f >> '${count}'; if [ "$(wc -l < '${count}')" -le 2 ]; then exit 255; fi; fi\nexec '${FAKE}' "$@"\n`, { mode: 0o755 });
      remote.ssh = wrap;
      const waits: (number | undefined)[] = [];
      const d = busyDeps(waits);
      d.render = ((r) => (waits.push(0), deps(`${okBody}\necho '{"state":"done","rc":0,"result":"ok","queueSec":4,"sha":"0000000abcdef","shaReason":""}' > out/status.json`).render(r)));
      d.follow = { caffeinate: false, backoffMs: 20, budgetMs: 0 };
      const io = fakeIo([UP], [0]);
      const err = sink();
      d.err = err;
      expect(await runRouted(P('run'), {}, root, d, io)).toBe(0);
      expect(waits).toHaveLength(1);
      expect(io.noted).toEqual([255, 0]);
      expect(io.macRuns).toEqual([]);
      // Submission lines only: the reattach also prints a sha-mismatch WARNING naming the job (requested sha is a placeholder there).
      const ids = [...err.text().matchAll(/^PC job (\S+) /gm)].map((m) => m[1]);
      expect(ids).toHaveLength(1);
      expect(readdirIds(root)).toEqual(ids);
    });

    it('--pc with a busy probe submits at once (no lane wait override)', async () => {
      const waits: (number | undefined)[] = [];
      const io = fakeIo([BUSY]);
      expect(await runRouted(P('run', '--pc'), {}, root, busyDeps(waits), io)).toBe(95);
      expect(waits).toEqual([undefined]);
      expect(io.slept).toEqual([]);
    });

    it('Ctrl-C while waiting returns 130 with no job and no Mac run', async () => {
      const io = fakeIo([BUSY]);
      const ctl = new AbortController();
      io.sleep = (sec) => {
        io.slept.push(sec);
        ctl.abort();
        return Promise.resolve();
      };
      expect(await runRouted(P('run'), {}, root, deps(okBody), io, ctl.signal)).toBe(130);
      expect(io.slept).toEqual([30]);
      expect(io.macRuns).toEqual([]);
      expect(io.noted).toEqual([]);
    });

    it('PC down and the Mac overloaded: waits, then gives up with exit 89', async () => {
      const io = fakeIo([DOWN]);
      io.load = 30;
      const err = sink();
      expect(await runRouted(P('run'), { TTE_ALLOW_MAC_E2E: '1', TTE_MAC_LOAD_WAIT_SEC: '240', TTE_E2E_RETRY_89_SEC: '0' }, root, deps(okBody, sink(), err), io)).toBe(89);
      expect(io.slept.reduce((a, b) => a + b, 0)).toBe(240);
      expect(io.macRuns).toEqual([]);
      expect(err.text()).toMatch(/no runner/);
    });

    it('exit 89 is retried in 30 s slices, bounded; load clearing runs on the Mac', async () => {
      const io = fakeIo([DOWN]);
      io.load = 30;
      io.sleep = (sec) => {
        io.slept.push(sec);
        if (io.slept.reduce((a, b) => a + b, 0) >= 300) io.load = 1;
        return Promise.resolve();
      };
      const err = sink();
      expect(await runRouted(P('run'), { TTE_ALLOW_MAC_E2E: '1', TTE_MAC_LOAD_WAIT_SEC: '240' }, root, deps(okBody, sink(), err), io)).toBe(0);
      expect(io.macRuns).toHaveLength(1);
      expect(err.text()).toMatch(/retrying/);
    });

    it('exit 89 stays 89 once the retry budget is spent', async () => {
      const io = fakeIo([DOWN]);
      io.load = 30;
      expect(await runRouted(P('run'), { TTE_ALLOW_MAC_E2E: '1', TTE_MAC_LOAD_WAIT_SEC: '240', TTE_E2E_RETRY_89_SEC: '60' }, root, deps(okBody), io)).toBe(89);
      expect(io.slept.reduce((a, b) => a + b, 0)).toBe(300);
      expect(io.macRuns).toEqual([]);
    });

    it('Mac exit 75 (no browser slot) goes back to the PC when it is up', async () => {
      const io = fakeIo([DOWN, UP], [75]);
      expect(await runRouted(P('run'), { TTE_ALLOW_MAC_E2E: '1' }, root, deps(okBody), io)).toBe(0);
      expect(io.macRuns).toHaveLength(1);
      expect(io.noted).toEqual([0]);
    });

    it('the Mac result is final (a red Mac run is not rerun on the PC)', async () => {
      const io = fakeIo([DOWN, UP], [1]);
      expect(await runRouted(P('run'), { TTE_ALLOW_MAC_E2E: '1' }, root, deps(okBody), io)).toBe(1);
      expect(io.noted).toEqual([]);
    });

  });
});
