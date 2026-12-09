import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runRouted } from '../../tools/ci/e2e-route';
import type { Remote } from '../../tools/ci/pc-remote';
import { BUSY, DOWN, FAKE, fakeIo, makeDeps, okBody, P, sink } from './e2e-route-testkit';

describe('short e2e is PC only by default (e2e-short-pc-only-default)', () => {
  let root: string;
  let remote: Remote;
  beforeEach(() => {
    mkdirSync('.scratch', { recursive: true });
    root = resolve(mkdtempSync(join('.scratch', 'spo-')));
    remote = { alias: 'spo', distro: 'Ubuntu', ssh: FAKE };
  });
  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('PC busy with --pc-fallback mac and no override: never the Mac', async () => {
    const io = fakeIo([BUSY]);
    const env = { TTE_PC_BUSY_WAIT_SEC: '1', TTE_E2E_RETRY_89_SEC: '0' };
    await runRouted(P('run', '--pc-fallback', 'mac'), env, root, makeDeps(remote, okBody, sink(), sink()), io);
    expect(io.macRuns).toEqual([]);
  });

  it('PC down with TTE_E2E_FALLBACK=mac and no override: exit 94, never the Mac', async () => {
    const io = fakeIo([DOWN]);
    expect(await runRouted(P('run'), { TTE_E2E_FALLBACK: 'mac' }, root, makeDeps(remote, okBody, sink(), sink()), io)).toBe(94);
    expect(io.macRuns).toEqual([]);
  });

  it('TTE_ALLOW_MAC_E2E=1 stays the sole override: a down PC may use the Mac', async () => {
    const io = fakeIo([DOWN]);
    await runRouted(P('run'), { TTE_E2E_FALLBACK: 'mac', TTE_ALLOW_MAC_E2E: '1' }, root, makeDeps(remote, okBody, sink(), sink()), io);
    expect(io.macRuns.length).toBeGreaterThan(0);
  });
});
