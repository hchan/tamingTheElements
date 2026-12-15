import { describe, expect, it } from 'vitest';
import { DEFAULT_SIM_FLAGS } from '../../src/core/flags';
import { applySimFlagOverride, parseSimFlagOverride, SIM_FLAGS_ENV } from '../../tools/sim/sim-flag-override';

describe('parseSimFlagOverride', () => {
  it('is empty when absent or blank', () => {
    expect(parseSimFlagOverride(undefined)).toEqual({});
    expect(parseSimFlagOverride('')).toEqual({});
    expect(parseSimFlagOverride('  ')).toEqual({});
  });
  it('turns a bare name on and accepts =1/=0/=true/=false/=on/=off', () => {
    expect(parseSimFlagOverride('withCrowdControl')).toEqual({ withCrowdControl: true });
    expect(parseSimFlagOverride('withCrowdControl=0, withOverTime=off')).toEqual({ withCrowdControl: false, withOverTime: false });
    expect(parseSimFlagOverride('withSummons=true')).toEqual({ withSummons: true });
  });
  it('rejects unknown names, naming the variable and the known flags', () => {
    expect(() => parseSimFlagOverride('withNothing')).toThrow(new RegExp(`${SIM_FLAGS_ENV}.*unknown sim flag "withNothing".*withCrowdControl`));
  });
  it('rejects bad values and duplicates', () => {
    expect(() => parseSimFlagOverride('withSummons=maybe')).toThrow(/withSummons.*maybe/);
    expect(() => parseSimFlagOverride('withSummons,withSummons=0')).toThrow(/duplicate/);
  });
});

describe('applySimFlagOverride', () => {
  it('returns the very same flags when the override is empty (byte-identical outputs)', () => {
    const f = { ...DEFAULT_SIM_FLAGS, rulesetArcade: true };
    expect(applySimFlagOverride(f, undefined)).toBe(f);
  });
  it('layers the override on top', () => {
    expect(applySimFlagOverride(DEFAULT_SIM_FLAGS, 'withCrowdControl').withCrowdControl).toBe(true);
  });
});
