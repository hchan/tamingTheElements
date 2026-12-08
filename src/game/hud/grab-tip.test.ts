import { describe, expect, it } from 'vitest';
import { describeWithGrab, grabTip } from './grab-tip';

describe('grabTip', () => {
  it('names the guard-beating grab and its throw distance', () => {
    expect(grabTip({ grab: true, grabThrowPx: 160 })).toBe('Grab: beats Guard, throws the foe 160 px');
  });
  it('drops the distance when the grab does not throw', () => {
    expect(grabTip({ grab: true })).toBe('Grab: beats Guard');
  });
  it('treats a non-finite distance as no throw', () => {
    expect(grabTip({ grab: true, grabThrowPx: Infinity })).toBe('Grab: beats Guard');
    expect(grabTip({ grab: true, grabThrowPx: NaN })).toBe('Grab: beats Guard');
  });
  it('is empty for a normal ability', () => {
    expect(grabTip({})).toBe('');
    expect(grabTip({ grabThrowPx: 80 })).toBe('');
  });
  it('appends to a description only for grabs', () => {
    expect(describeWithGrab('A grab that beats Guard', { grab: true, grabThrowPx: 160 })).toBe('A grab that beats Guard\nGrab: beats Guard, throws the foe 160 px');
    expect(describeWithGrab('Fireball', {})).toBe('Fireball');
  });
});
