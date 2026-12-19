import { describe, expect, it } from 'vitest';
import type { ArcadeBar } from './action-bar';
import { stunLine } from './stun-line';

const base: ArcadeBar = { meter: 0, weatherCharge: 0, guard: 0, guarding: false, dashIn: 0, chargeIn: 0, cleanseIn: 0, keepCharge: false };

// Mutation audit 1218cd. Equivalent mutant: `bar.swapBlock?.startsWith(...) === true` loses nothing observable when
// `=== true` is dropped (undefined is falsy in `&&`).
describe('stunLine mutation audit', () => {
  it('only a STUN-prefixed swapBlock counts as a tag stun', () => {
    expect(stunLine({ ...base, runBlock: 'stunned', swapBlock: 'WAIT' })).toBe('Stunned: actions locked');
    expect(stunLine({ ...base, runBlock: 'stunned', swapBlock: 'xSTUN' })).toBe('Stunned: actions locked');
    expect(stunLine({ ...base, swapBlock: 'STUN 0.2s' })).toBe('Stunned: tag and actions locked');
    expect(stunLine({ ...base, swapBlock: 'STUN' })).toBe('Stunned: tag and actions locked');
  });
  it('a tag stun without hasTag and without a run stun says nothing', () => {
    expect(stunLine({ ...base, swapBlock: 'STUN 0.2s' }, false)).toBeUndefined();
  });
  it('a tag stun wins over a rooted run block', () => {
    expect(stunLine({ ...base, runBlock: 'rooted', swapBlock: 'STUN 0.2s' })).toBe('Stunned: tag and actions locked');
  });
  it('rooted only reads as rooted, with no seconds', () => {
    expect(stunLine({ ...base, runBlock: 'rooted', stunTicks: 30 })).toBe("Rooted: can't run");
    expect(stunLine({ ...base, runBlock: 'rooted' }, false)).toBe("Rooted: can't run");
  });
  it('seconds appear only for ticks above zero, rounded up to tenths', () => {
    expect(stunLine({ ...base, runBlock: 'stunned', stunTicks: 0 })).toBe('Stunned: actions locked');
    expect(stunLine({ ...base, runBlock: 'stunned', stunTicks: -5 })).toBe('Stunned: actions locked');
    expect(stunLine({ ...base, runBlock: 'stunned', stunTicks: 1 })).toBe('Stunned 0.1s: actions locked');
    expect(stunLine({ ...base, runBlock: 'stunned', stunTicks: 6 })).toBe('Stunned 0.2s: actions locked');
    expect(stunLine({ ...base, runBlock: 'stunned', stunTicks: 50 })).toBe('Stunned 1.0s: actions locked');
    expect(stunLine({ ...base, runBlock: 'stunned', stunTicks: 30 }, false)).toBe('Stunned 0.6s: actions locked');
  });
  it('a tag stun with ticks uses the tag wording and seconds', () => {
    expect(stunLine({ ...base, swapBlock: 'STUN 0.6s', stunTicks: 30 })).toBe('Stunned 0.6s: tag and actions locked');
  });
  it('no block gives undefined', () => {
    expect(stunLine(undefined)).toBeUndefined();
    expect(stunLine(undefined, false)).toBeUndefined();
    expect(stunLine({ ...base, runBlock: undefined })).toBeUndefined();
  });
});
