import { describe, it, expect } from 'vitest';
import { BAND_H, BAND_HIGH_Y, BAND_K, CASTER_WEIGHT, LANDSCAPE_WINDOW, bandExt, bandHidesWeather, sweptSpan } from './super-band';
import { superBandSlot } from './super-slot';

describe('bandExt', () => {
  it('is half the band at scale k plus half a rule', () => {
    expect(bandExt(1)).toBe(BAND_H / 2 + 3);
    expect(bandExt(0.5)).toBe(43);
    expect(bandExt(0)).toBe(3);
  });
  it('shrinks with each step of BAND_K', () => {
    for (let i = 1; i < BAND_K.length; i++) expect(bandExt(BAND_K[i] ?? 0)).toBeLessThan(bandExt(BAND_K[i - 1] ?? 0));
  });
});

describe('sweptSpan', () => {
  it('pads head 12 and feet 24 at zoom 1', () => {
    expect(sweptSpan(300, 400, 350, 1, 2)).toEqual({ top: 288, bottom: 424, w: 2 });
  });
  it('zoom spreads rows away from the anchor on both sides', () => {
    const s = sweptSpan(300, 400, 350, 2, 1);
    expect(s.top).toBe(300 - 50 - 12);
    expect(s.bottom).toBe(450 + 24);
  });
  it('a zoom below 1 never shrinks the box below its own rows', () => {
    expect(sweptSpan(300, 400, 350, 0.5, 1)).toEqual({ top: 288, bottom: 424, w: 1 });
  });
  it('rounds outward (floor top, ceil bottom)', () => {
    const s = sweptSpan(300.5, 400.5, 350, 1, 1);
    expect(s.top).toBe(288);
    expect(s.bottom).toBe(425);
  });
});

describe('bandHidesWeather', () => {
  it('flips exactly at the weather line', () => {
    const e = bandExt(1);
    expect(bandHidesWeather(240 + e, 1)).toBe(false);
    expect(bandHidesWeather(240 + e - 1, 1)).toBe(true);
  });
  it('a smaller band clears the line from a lower row sooner', () => {
    expect(bandHidesWeather(300, 1)).toBe(true);
    expect(bandHidesWeather(300, 0.6)).toBe(false);
  });
});

describe('superBandSlot', () => {
  const leftWall = { x0: -100, y0: 0, x1: 400, y1: 720 };
  const rightWall = { x0: 880, y0: 0, x1: 1380, y1: 720 };

  it('with no fighters and no avoid takes the biggest band on the preferred row for either caster side', () => {
    for (const side of [-1, 1] as const) {
      const s = superBandSlot([], [], side);
      expect(s).toEqual({ y: BAND_HIGH_Y, k: 1, ext: bandExt(1), cost: 0, side });
    }
  });
  it('the preferred row is inside the landscape window', () => {
    expect(BAND_HIGH_Y - bandExt(1)).toBeGreaterThanOrEqual(LANDSCAPE_WINDOW.top);
  });
  it('a fighter on the preferred row pushes the band to a clear row', () => {
    const s = superBandSlot([{ top: 100, bottom: 300, w: 1 }], [], -1);
    expect(s.cost).toBe(0);
    expect(s.y - s.ext).toBeGreaterThanOrEqual(300);
    expect(s.y + s.ext).toBeLessThanOrEqual(LANDSCAPE_WINDOW.bottom);
  });
  it('shrinks the band when only a smaller one fits between two fighters', () => {
    const spans = [
      { top: 0, bottom: 300, w: 1 },
      { top: 450, bottom: 720, w: 1 },
    ];
    const s = superBandSlot(spans, [], 1);
    expect(s.cost).toBe(0);
    expect(s.k).toBeLessThan(1);
    expect(s.y - s.ext).toBeGreaterThanOrEqual(300);
    expect(s.y + s.ext).toBeLessThanOrEqual(450);
  });
  it('when no row clears everyone it crosses the lighter foe, not the caster', () => {
    const caster = { top: 0, bottom: 400, w: CASTER_WEIGHT };
    const foe = { top: 400, bottom: 720, w: 1 };
    const s = superBandSlot([caster, foe], [], 1);
    expect(s.cost).toBeGreaterThan(0);
    expect(s.y - s.ext).toBeGreaterThanOrEqual(400);
  });
  it('keeps the caster side when its portrait clears the avoid rects', () => {
    expect(superBandSlot([], [rightWall], -1).side).toBe(-1);
    expect(superBandSlot([], [leftWall], 1).side).toBe(1);
  });
  it('flips to the other side when the caster side is blocked', () => {
    expect(superBandSlot([], [leftWall], -1).side).toBe(1);
    expect(superBandSlot([], [rightWall], 1).side).toBe(-1);
  });
  it('shows no portrait (side 0) when both sides are blocked', () => {
    expect(superBandSlot([], [leftWall, rightWall], -1).side).toBe(0);
    expect(superBandSlot([], [leftWall, rightWall], 1).side).toBe(0);
  });
  it('moves to a row where a portrait fits when the preferred row has none', () => {
    const bar = [{ x0: -100, y0: 100, x1: 1400, y1: 300 }];
    const s = superBandSlot([], bar, -1);
    expect(s.cost).toBe(0);
    expect(s.side).not.toBe(0);
    expect(s.y).not.toBe(BAND_HIGH_Y);
  });
  it('honours a custom window and its preferred row', () => {
    const s = superBandSlot([], [], 1, { top: 0, bottom: 1000, high: 800 });
    expect(s.y).toBe(800);
    expect(s.k).toBe(1);
  });
  it('falls back to the preferred row at full scale when the window is too small for any band', () => {
    const s = superBandSlot([{ top: 0, bottom: 50, w: 1 }], [], -1, { top: 0, bottom: 10, high: 5 });
    expect(s).toEqual({ y: 5, k: 1, ext: bandExt(1), cost: 0, side: -1 });
  });
});
