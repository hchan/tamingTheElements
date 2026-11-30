import { describe, expect, it } from 'vitest';
import { pcRetryEnv } from '../../tools/ci/nightly-fix-state';
import { fullRunCalls, go, routeEnvs, routeLog, useHarness, WIDE } from './nightly-fix-harness';

const HIGH = 'high';

describe('nightly fix loop PC priority (owner 2026-11-30)', () => {
  useHarness();

  it('pcRetryEnv adds TTE_PC_PRIORITY=high and keeps the rest', () => {
    expect(pcRetryEnv({ A: '1' })).toEqual({ A: '1', TTE_PC_PRIORITY: HIGH });
  });

  it('the per-spec re-run router call carries TTE_PC_PRIORITY=high', () => {
    go();
    const reruns = routeLog.filter((r) => r.line.includes('run --pc -- '));
    expect(reruns.length).toBeGreaterThan(0);
    for (const r of reruns) expect(r.env['TTE_PC_PRIORITY']).toBe(HIGH);
  });

  it('a collateral full run, its detach and attach, and every other router call carry it', () => {
    go({ mergedNames: WIDE });
    expect(fullRunCalls()).toHaveLength(1);
    const detach = routeLog.filter((r) => r.line.includes('--pc-detach'));
    const attach = routeLog.filter((r) => r.line.includes('--pc-attach'));
    expect(detach).toHaveLength(1);
    expect(attach.length).toBeGreaterThan(0);
    for (const r of [...detach, ...attach]) expect(r.env['TTE_PC_PRIORITY']).toBe(HIGH);
    // classify, re-run and verify calls are the remaining router calls
    const rest = routeLog.filter((r) => !detach.includes(r) && !attach.includes(r));
    expect(rest.length).toBeGreaterThan(0);
    for (const r of rest) expect(r.env['TTE_PC_PRIORITY']).toBe(HIGH);
    expect(routeEnvs.length).toBe(routeLog.length);
  });
});
