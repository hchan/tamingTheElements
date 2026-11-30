import { describe, expect, it } from 'vitest';
import { pcRetryEnv } from '../../tools/ci/nightly-fix-state';
import { go, routeEnvs, useHarness } from './nightly-fix-harness';

describe('nightly fix loop PC priority (owner 2026-11-30)', () => {
  useHarness();

  it('pcRetryEnv adds TTE_PC_PRIORITY=high and keeps the rest', () => {
    expect(pcRetryEnv({ A: '1' })).toEqual({ A: '1', TTE_PC_PRIORITY: 'high' });
  });

  it('every e2e-route retry the loop spawns carries TTE_PC_PRIORITY=high', () => {
    go();
    expect(routeEnvs.length).toBeGreaterThan(0);
    for (const e of routeEnvs) expect(e['TTE_PC_PRIORITY']).toBe('high');
  });
});
