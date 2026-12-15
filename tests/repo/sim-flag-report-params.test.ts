import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FULL_PARAMS, forcedFlagsWarning, withForcedFlags } from '../../tools/sim/balance';
import { main } from '../../tools/sim/run-match';
import { SIM_FLAGS_ENV, simFlagOverrideLabel } from '../../tools/sim/sim-flag-override';

describe('forced sim flags in report params', () => {
  it('labels the override normalized, and nothing when absent', () => {
    expect(simFlagOverrideLabel(undefined)).toBeUndefined();
    expect(simFlagOverrideLabel(' ')).toBeUndefined();
    expect(simFlagOverrideLabel('withCrowdControl, withOverTime=off')).toBe('withCrowdControl=1,withOverTime=0');
  });
  it('records simFlags in params only when set (same object otherwise)', () => {
    expect(withForcedFlags(FULL_PARAMS, undefined)).toBe(FULL_PARAMS);
    expect(withForcedFlags(FULL_PARAMS, 'withCrowdControl=1')).toEqual({ ...FULL_PARAMS, simFlags: 'withCrowdControl=1' });
  });
  it('warns by variable name and label', () => {
    expect(forcedFlagsWarning('withCrowdControl=1')).toMatch(new RegExp(`^WARN: .*${SIM_FLAGS_ENV}=withCrowdControl=1`));
  });
});

describe('sim:match with a valid TTE_SIM_FLAGS override', () => {
  let out: string[];
  let err: string[];
  beforeEach(() => {
    out = [];
    err = [];
    vi.spyOn(console, 'log').mockImplementation((...a: unknown[]) => void out.push(a.join(' ')));
    vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => void err.push(a.join(' ')));
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });
  const run = ['--a', 'fiara', '--b', 'pax', '--seeds=1', '--max-ticks=50', '--json'];
  it('runs, notes the forced flags and adds simFlags to the json', () => {
    vi.stubEnv(SIM_FLAGS_ENV, 'withCrowdControl');
    expect(main(run)).toBe(0);
    expect(err.join('\n')).toContain('forced sim flags (TTE_SIM_FLAGS=withCrowdControl=1)');
    expect((JSON.parse(out.join('\n')) as { simFlags?: string }).simFlags).toBe('withCrowdControl=1');
  });
  it('prints nothing extra without it', () => {
    vi.stubEnv(SIM_FLAGS_ENV, '');
    expect(main(run)).toBe(0);
    expect(err).toEqual([]);
    expect(JSON.parse(out.join('\n'))).not.toHaveProperty('simFlags');
  });
});
