import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GATE_COMMAND, LANES, renderJob, type JobSpec } from '../../tools/ci/pc-job';

let root: string;
beforeEach(() => {
  mkdirSync('.scratch', { recursive: true });
  root = resolve(mkdtempSync(join('.scratch', 'pcgate-')));
});
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

const gate = (over: Partial<JobSpec> = {}): JobSpec => ({
  id: '20261127-020000-unit-abc123',
  lane: 'unit',
  kind: 'gate',
  source: { sha: 'a'.repeat(40) },
  command: [],
  env: {},
  fetch: [],
  preflight: true,
  ...over,
});

describe('unit lane gate job', () => {
  it('has its own clone, lock, tmp, 10 min wait and 1500 s hard timeout', () => {
    expect(LANES.unit).toMatchObject({ clone: 'lanes/unit/tamingTheElements', lock: 'locks/unit.lock', tmp: 'tmp/unit', waitSec: 600, hardSec: 1500 });
    // full run: ~615 tests at ~39 s each is ~6.6 h (nightly 2026-12-01), so the cap is 7 h, not 4 h
    expect(LANES.full.hardSec).toBe(25200);
    for (const o of [LANES.short, LANES.full]) {
      expect(o.clone).not.toBe(LANES.unit.clone);
      expect(o.lock).not.toBe(LANES.unit.lock);
      expect(o.port).not.toBe(LANES.unit.port);
    }
  });

  it('renders valid bash that runs gate:commit with no browser env', () => {
    const { jobSh } = renderJob(gate());
    const f = join(root, 'j.sh');
    writeFileSync(f, jobSh);
    expect(spawnSync('bash', ['-n', f], { encoding: 'utf8', timeout: 60_000 }).status).toBe(0);
    expect(GATE_COMMAND).toBe('env VITEST_MAX_WORKERS=4 TTE_CPU_SLOT_SKIP=1 corepack pnpm gate:commit --keep-going --full');
    expect(jobSh).toContain('timeout -k 30 1500 env VITEST_MAX_WORKERS=4 TTE_CPU_SLOT_SKIP=1 corepack pnpm gate:commit --keep-going --full');
    expect(jobSh).toContain('locks/unit.lock');
    for (const banned of ['browser-slot', 'playwright', 'PLAYWRIGHT', 'E2E_PORT', 'TTE_E2E_LOCAL', 'pc-frame-check', 'DISPLAY', 'e2e-reporter']) {
      expect(jobSh).not.toContain(banned);
    }
  });

  it('uses only $HOME-relative paths', () => {
    const { jobSh, startSh } = renderJob(gate());
    for (const t of [jobSh, startSh]) {
      expect(t).not.toMatch(/\/Users\//);
      expect(t).not.toMatch(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/);
      expect(t).not.toMatch(/\b[\w.-]+@[\w-]+\.[\w.-]+/);
    }
    expect(jobSh).toContain('BASE=$HOME/tte-offload');
  });

  it('keeps kinds and lanes paired', () => {
    expect(() => renderJob(gate({ lane: 'short' }))).toThrow(/unit lane/);
    expect(() => renderJob(gate({ kind: 'e2e' }))).toThrow(/only runs gate/);
  });

  it('e2e lanes still render the Playwright env and browser-slot', () => {
    const { jobSh } = renderJob({ ...gate(), lane: 'short', kind: undefined, id: '20261127-020000-short-abc123', command: ['x'] });
    for (const need of ['browser-slot', 'TTE_E2E_LOCAL=1', 'PLAYWRIGHT_HTML_OPEN=never', 'playwright install chromium', 'pc-frame-check']) expect(jobSh).toContain(need);
  });
});

describe('reserved gate job and job key (pc-load-t4-gate-reserved)', () => {
  const gate = (over: Partial<JobSpec> = {}): JobSpec => ({
    id: 'unit-1', lane: 'unit', kind: 'gate', command: [], env: {}, fetch: [], preflight: false,
    source: { sha: 'a'.repeat(40) }, ...over,
  });
  it('the reserved job.sh has no load wait and marks unit.gate-pending', () => {
    const { jobSh } = renderJob(gate({ reserved: true, waitSec: 2400 }));
    expect(jobSh).not.toContain('-le 10');
    expect(jobSh).toContain('touch "$PENDING"');
    expect(jobSh).toContain('MemAvailable');
  });
  it('a non-reserved unit job waits for load before taking the lock and yields to the marker', () => {
    const { jobSh } = renderJob(gate());
    expect(jobSh.indexOf('-le 10')).toBeGreaterThan(-1);
    expect(jobSh.indexOf('-le 10')).toBeLessThan(jobSh.indexOf('flock -w'));
    expect(jobSh.indexOf('find "$PENDING"')).toBeLessThan(jobSh.indexOf('flock -w'));
    expect(jobSh).not.toContain('touch "$PENDING"');
  });
  it('a non-reserved e2e job also waits for load before flock', () => {
    const { jobSh } = renderJob({ id: 'e1', lane: 'short', command: ['a'], env: {}, fetch: [], preflight: false, source: { sha: 'b'.repeat(40) } });
    expect(jobSh.indexOf('-le 10')).toBeLessThan(jobSh.indexOf('flock -w'));
  });
  it('the key ignores id, snapshot commit and spec arg order but not the tree', () => {
    const key = (s: JobSpec): string => /# tte-key: ([0-9a-f]{64})/.exec(renderJob(s).jobSh)?.[1] ?? '';
    const e = (id: string, sha: string, args: string[], tree = 't1'): JobSpec => ({ id, lane: 'short', command: ['pnpm', 'e2e', '--', ...args], env: {}, fetch: [], preflight: false, tree, source: { sha } });
    const a = key(e('id-a', 'a'.repeat(40), ['x.spec.ts', 'y.spec.ts']));
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(key(e('id-b', 'c'.repeat(40), ['y.spec.ts', 'x.spec.ts']))).toBe(a);
    expect(key(e('id-c', 'a'.repeat(40), ['x.spec.ts', 'y.spec.ts'], 't2'))).not.toBe(a);
  });
});
