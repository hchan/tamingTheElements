import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LONG_SEEDS, balanceRoute, fallsBackToMac, pcArgs, stripRouteFlags } from '../../tools/ci/balance-route';

describe('balance route', () => {
  it('keeps short runs on the Mac', () => {
    expect(balanceRoute([])).toBe('mac');
    expect(balanceRoute(['--ruleset', 'arcade', '--seeds', '4'])).toBe('mac');
    expect(balanceRoute(['--seeds', String(LONG_SEEDS - 1)])).toBe('mac');
  });
  it('sends long runs to the PC', () => {
    expect(balanceRoute(['--seeds', '32'])).toBe('pc');
    expect(balanceRoute(['--seeds=64'])).toBe('pc');
    expect(balanceRoute(['--ruleset', 'arcade'])).toBe('pc');
    expect(balanceRoute(['--ruleset', 'arcade', '--roster', 'full'])).toBe('pc');
    expect(balanceRoute(['--ruleset', 'arcade', '--team-size', '2'])).toBe('pc');
    expect(balanceRoute(['--ruleset', 'arcade', '--team-size', '2', '--seeds-2v2', '4'])).toBe('pc');
  });
  it('lets --local or TTE_BALANCE_LOCAL force the Mac and --pc force the PC', () => {
    expect(balanceRoute(['--seeds', '64', '--local'])).toBe('mac');
    expect(balanceRoute(['--seeds', '64'], { TTE_BALANCE_LOCAL: '1' })).toBe('mac');
    expect(balanceRoute(['--seeds', '4', '--pc'])).toBe('pc');
  });
  it('splits a routed run into jobs, since 64 seeds in one job is refused', () => {
    expect(pcArgs(['--ruleset', 'arcade'])).toEqual(['--ruleset', 'arcade', '--chunk-seeds', 'auto']);
  });
  it('strips route flags and falls back to the Mac only when the PC did not run', () => {
    expect(stripRouteFlags(['--', '--seeds', '64', '--local', '--pc'])).toEqual(['--seeds', '64']);
    expect([0, 1, 2, 90, 94].map(fallsBackToMac)).toEqual([false, false, false, true, true]);
  });
  it('is wired: balance:compare runs the router and offload-routes has the long row', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['balance:compare']).toContain('tools/ci/balance-route.ts');
    const data = JSON.parse(readFileSync('tools/ci/offload-routes.json', 'utf8')) as { routes: { job: string; placement: string; fallback?: string }[] };
    const row = data.routes.find((r) => r.job === 'balance:compare-long');
    expect(row?.placement).toBe('pc-first');
    expect(row?.fallback).toBe('mac');
  });
});
