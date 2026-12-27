import { describe, expect, it } from 'vitest';
import type { ArcadeBar } from './action-bar';
import { stunLine } from './stun-line';

const base: ArcadeBar = { meter: 0, weatherCharge: 0, guard: 0, guarding: false, dashIn: 0, chargeIn: 0, cleanseIn: 0, keepCharge: false };

describe('stunLine', () => {
  it('says nothing when nothing blocks the hero', () => {
    expect(stunLine(undefined)).toBeUndefined();
    expect(stunLine(base)).toBeUndefined();
    expect(stunLine({ ...base, swapBlock: 'WAIT' })).toBeUndefined();
  });
  it('names a stun, with the tag lock when the tag slot is stunned (2v2)', () => {
    expect(stunLine({ ...base, runBlock: 'stunned', swapBlock: 'STUN 0.6s', stunTicks: 30 })).toBe('Stunned 0.6s: tag and actions locked');
    expect(stunLine({ ...base, runBlock: 'stunned' })).toBe('Stunned: actions locked');
    // 1v1 has no Tag slot: the line must not mention it.
    expect(stunLine({ ...base, runBlock: 'stunned', swapBlock: 'STUN 0.6s', stunTicks: 30 }, false)).toBe('Stunned 0.6s: actions locked');
  });
  it('says Run breaks free only when the bar says the press would be accepted', () => {
    const stunned: ArcadeBar = { ...base, runBlock: 'stunned', stunTicks: 30, runBreak: true };
    expect(stunLine(stunned)).toBe('Stunned 0.6s: Run breaks free');
    expect(stunLine({ ...stunned, swapBlock: 'STUN 0.6s' })).toBe('Stunned 0.6s: tag locked, Run breaks free');
    expect(stunLine({ ...base, runBlock: 'stunned', stunTicks: 30 })).toBe('Stunned 0.6s: actions locked');
  });
  it('treats non-finite stun ticks like 0 (no seconds)', () => {
    for (const stunTicks of [Infinity, NaN, -Infinity]) {
      expect(stunLine({ ...base, runBlock: 'stunned', stunTicks })).toBe('Stunned: actions locked');
    }
  });
  it('names a Snag root', () => {
    expect(stunLine({ ...base, runBlock: 'rooted' })).toBe("Rooted: can't run");
  });
});
