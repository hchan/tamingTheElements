import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LANES } from '../../tools/ci/pc-job';
import { buildSpec } from '../../tools/ci/e2e-route';
import { P } from './e2e-route-testkit';

const src = { sha: 'a'.repeat(40), bytes: 0 };

describe('e2e workers (owner 2026-12-20)', () => {
  it('config default is 1 and TTE_E2E_WORKERS overrides it', () => {
    expect(readFileSync('playwright.config.ts', 'utf8')).toContain("workers: Number(process.env['TTE_E2E_WORKERS'] ?? 1)");
  });
  it('full lane runs 4 workers; short and unit stay 1', () => {
    expect(LANES.full.workers).toBe(4);
    expect(LANES.short.workers).toBe(1);
    expect(LANES.unit.workers).toBe(1);
  });
  it('full lane job env: retries 1, workers 4; short: retries 1, workers 1; --workers 1 overrides', () => {
    const full = buildSpec(P('run', '--full'), 'j1', 'full', src);
    expect(full.env['TTE_E2E_RETRIES']).toBe('1');
    expect(full.env['TTE_E2E_WORKERS']).toBe('4');
    const short = buildSpec(P('run', 'tests/e2e/x.spec.ts'), 'j2', 'short', src);
    expect(short.env['TTE_E2E_RETRIES']).toBe('1');
    expect(short.env['TTE_E2E_WORKERS']).toBe('1');
    const one = buildSpec(P('run', '--full', '--workers', '1'), 'j3', 'full', src);
    expect(one.workers).toBe(1);
    expect(one.env['TTE_E2E_WORKERS']).toBe('1');
  });
  it('flake runs keep config defaults (no workers or retries env)', () => {
    const f = buildSpec(P('flake', 'tests/e2e/x.spec.ts'), 'j4', 'full', src);
    expect(f.env['TTE_E2E_WORKERS']).toBeUndefined();
    expect(f.env['TTE_E2E_RETRIES']).toBeUndefined();
  });
});
