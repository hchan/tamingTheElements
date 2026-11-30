import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ probes: 0, queues: 0 }));
vi.mock('../../tools/ci/pc-probe', async (orig) => ({
  ...(await orig<typeof import('../../tools/ci/pc-probe')>()),
  probe: () => {
    h.probes += 1;
    return Promise.reject(new Error('probe reached (stub, no ssh)'));
  },
}));
vi.mock('../../tools/ci/e2e-route-remote', async (orig) => ({
  ...(await orig<typeof import('../../tools/ci/e2e-route-remote')>()),
  defaultRemote: () => ({}),
  queueEnabled: () => false,
  viaQueue: () => false,
}));
vi.mock('../../tools/ci/e2e-route-lanes', async (orig) => ({
  ...(await orig<typeof import('../../tools/ci/e2e-route-lanes')>()),
  realCount: () => undefined,
}));
vi.mock('../../tools/gpu-queue/client', () => ({
  queueClient: () => {
    h.queues += 1;
    return {};
  },
}));

import { main } from '../../tools/ci/e2e-route';
import { FLAG_TTL_SEC, flagFileFor, writeFlag } from '../../tools/ci/pc-flag';
import { cacheFile, keyOf } from '../../tools/ci/pc-probe';

const ALIAS = 'fake-alias-for-test';
const dirs: string[] = [];
let repo = '';
let flag = '';
const env = { TTE_REMOTE: ALIAS, TTE_E2E_RETRY_89_SEC: '0' };

beforeEach(() => {
  h.probes = 0;
  h.queues = 0;
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  repo = mkdtempSync(join(process.cwd(), '.scratch', 'route-flag-'));
  dirs.push(repo);
  spawnSync('git', ['init', '-q'], { cwd: repo });
  flag = flagFileFor(cacheFile(repo));
  vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
});
afterEach(() => {
  vi.restoreAllMocks();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('e2e router honours the PC-down flag', () => {
  it('a fresh unreachable flag exits 94 before any probe or queue', async () => {
    writeFlag(flag, { reachable: false, at: Date.now() - 30_000, key: keyOf(ALIAS) });
    expect(await main(['run'], env, repo)).toBe(94);
    expect(h.probes).toBe(0);
    expect(h.queues).toBe(0);
  });
  it('no flag: the router goes on to probe', async () => {
    expect(await main(['run'], env, repo)).not.toBe(94);
    expect(h.probes).toBeGreaterThan(0);
  });
  it('a stale flag is ignored: the router goes on to probe', async () => {
    writeFlag(flag, { reachable: false, at: Date.now() - (FLAG_TTL_SEC + 60) * 1000, key: keyOf(ALIAS) });
    expect(await main(['run'], env, repo)).not.toBe(94);
    expect(h.probes).toBeGreaterThan(0);
  });
});
