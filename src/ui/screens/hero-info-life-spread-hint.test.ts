import { describe, expect, it } from 'vitest';
import { lifeSpreadHint } from './hero-info';

// Six values: lo = sorted[2] = 30, hi = sorted[4] = 50.
const ROSTER = [60, 10, 40, 20, 50, 30];

describe('lifeSpreadHint', () => {
  it('reads average when fewer than three lives are rostered', () => {
    expect(lifeSpreadHint(5, [])).toBe('average');
    expect(lifeSpreadHint(5, [1])).toBe('average');
    expect(lifeSpreadHint(100, [1, 2])).toBe('average');
  });

  it('reads average when every life is equal (lo === hi)', () => {
    expect(lifeSpreadHint(10, [10, 10, 10])).toBe('average');
    expect(lifeSpreadHint(99, [10, 10, 10, 10])).toBe('average');
  });

  it('reads high at the upper cut point and above it', () => {
    expect(lifeSpreadHint(50, ROSTER)).toBe('high');
    expect(lifeSpreadHint(51, ROSTER)).toBe('high');
    expect(lifeSpreadHint(1000, ROSTER)).toBe('high');
  });

  it('reads low below the lower cut point', () => {
    expect(lifeSpreadHint(29, ROSTER)).toBe('low');
    expect(lifeSpreadHint(0, ROSTER)).toBe('low');
  });

  it('reads average between the cut points, lower cut point included', () => {
    expect(lifeSpreadHint(30, ROSTER)).toBe('average');
    expect(lifeSpreadHint(40, ROSTER)).toBe('average');
    expect(lifeSpreadHint(49, ROSTER)).toBe('average');
  });

  it('does not mutate the roster array it is given', () => {
    const roster = [3, 1, 2];
    lifeSpreadHint(2, roster);
    expect(roster).toEqual([3, 1, 2]);
  });
});
