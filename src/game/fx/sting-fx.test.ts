import { describe, expect, it } from 'vitest';
import { STING_HOLD, STING_LIFE_MS, STING_SPEED, stingAlpha, stingCastDir, stingFanAngles, stingSpawnsOn } from './sting-fx';

describe('stingFanAngles', () => {
  it('gives count rays, symmetric about the aim, spread wide in total', () => {
    const a = stingFanAngles(0, 5, 40);
    expect(a).toHaveLength(5);
    expect(a[0]).toBeCloseTo(-20);
    expect(a[2]).toBeCloseTo(0);
    expect(a[4]).toBeCloseTo(20);
  });
  it('turns with the aim: north is -90 degrees on screen, west -180', () => {
    expect(stingFanAngles(2, 3, 30)[1]).toBeCloseTo(-90);
    expect(stingFanAngles(4, 3, 30)[1]).toBeCloseTo(-180);
  });
  it('a single ray points straight along the aim', () => {
    expect(stingFanAngles(6, 1, 40)).toEqual([-270]);
  });
});

describe('stingCastDir', () => {
  it('uses the 8-way aim (a diagonal) rather than the 4-way facing when Arcade gives one', () => {
    expect(stingCastDir({ aim: () => 1 }, { id: 3, dir: 0 })).toBe(1);
    expect(stingFanAngles(stingCastDir({ aim: () => 1 }, { id: 3, dir: 0 }), 1, 0)[0]).toBeCloseTo(-45);
  });
  it('falls back to the facing without an aim', () => {
    expect(stingCastDir(undefined, { id: 3, dir: 4 })).toBe(4);
  });
});

describe('fan visibility and spawn tick', () => {
  it('spawns on the tick the slot readyTick rises, not before the first sample or while it holds', () => {
    expect(stingSpawnsOn(undefined, 300)).toBe(false);
    expect(stingSpawnsOn(100, 100)).toBe(false);
    expect(stingSpawnsOn(100, 145)).toBe(true);
    expect(stingSpawnsOn(145, 100)).toBe(false);
  });
  it('stays at alpha 1.0 for at least 0.3 s, then fades to 0, and travels a readable distance', () => {
    expect(STING_LIFE_MS * STING_HOLD).toBeGreaterThanOrEqual(300);
    expect(stingAlpha(0)).toBe(1);
    expect(stingAlpha(300 / STING_LIFE_MS)).toBe(1);
    expect(stingAlpha(1)).toBe(0);
    expect(stingAlpha((1 + STING_HOLD) / 2)).toBeCloseTo(0.5);
    expect((STING_SPEED.min * STING_LIFE_MS) / 1000).toBeGreaterThan(60);
  });
});
