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
    expect(spawnSync('bash', ['-n', f], { encoding: 'utf8' }).status).toBe(0);
    expect(GATE_COMMAND).toBe('env VITEST_MAX_WORKERS=4 TTE_CPU_SLOT_SKIP=1 corepack pnpm gate:commit');
    expect(jobSh).toContain('timeout -k 30 1500 env VITEST_MAX_WORKERS=4 TTE_CPU_SLOT_SKIP=1 corepack pnpm gate:commit');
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
