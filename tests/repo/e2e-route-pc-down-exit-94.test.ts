import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runRouted } from '../../tools/ci/e2e-route';
import type { Remote } from '../../tools/ci/pc-remote';
import { DOWN, FAKE, fakeIo, makeDeps, okBody, P, ranOn, sink, UP } from './e2e-route-testkit';

describe('router with the PC down (e2e-router-pc-down-exit-94)', () => {
  let root: string;
  let remote: Remote;
  beforeEach(() => {
    mkdirSync('.scratch', { recursive: true });
    root = resolve(mkdtempSync(join('.scratch', 'd94-')));
    remote = { alias: 'd94', distro: 'Ubuntu', ssh: FAKE };
  });
  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('down on the first probe: exit 94 at once, no wait, no Mac', async () => {
    const io = fakeIo([DOWN]);
    const err = sink();
    expect(await runRouted(P('run'), {}, root, makeDeps(remote, okBody, sink(), err), io)).toBe(94);
    expect(io.slept).toEqual([]);
    expect(io.macRuns).toEqual([]);
    expect(err.text()).toContain('PC down');
    expect(ranOn(err)).toBe('nowhere -> exit 94');
  });

  it('policy mac with a down PC: exit 94, never the Mac', async () => {
    const io = fakeIo([DOWN]);
    expect(await runRouted(P('run'), { TTE_E2E_FALLBACK: 'mac' }, root, makeDeps(remote, okBody, sink(), sink()), io)).toBe(94);
    expect(io.macRuns).toEqual([]);
  });

  it('TTE_PC_WAIT_SEC opts back into waiting for a down PC', async () => {
    const io = fakeIo([DOWN, UP]);
    const code = await runRouted(P('run'), { TTE_PC_WAIT_SEC: '300' }, root, makeDeps(remote, okBody, sink(), sink()), io);
    expect(io.slept.length).toBeGreaterThan(0);
    expect(code).toBe(0);
    expect(io.macRuns).toEqual([]);
  });

  it('stopped while waiting on a down PC: exit 94, not 130', async () => {
    const io = fakeIo([DOWN]);
    const ctl = new AbortController();
    io.sleep = () => {
      ctl.abort();
      return Promise.resolve();
    };
    const err = sink();
    const code = await runRouted(P('run'), { TTE_PC_WAIT_SEC: '300' }, root, makeDeps(remote, okBody, sink(), err), io, ctl.signal);
    expect(code).toBe(94);
    expect(ranOn(err)).toBe('nowhere -> exit 94');
  });

  it('stopped while the PC was not down: exit 130', async () => {
    const io = fakeIo([UP]);
    const ctl = new AbortController();
    ctl.abort();
    expect(await runRouted(P('run'), {}, root, makeDeps(remote, okBody, sink(), sink()), io, ctl.signal)).toBe(130);
  });
});
