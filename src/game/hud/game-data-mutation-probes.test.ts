import { SimEventKind, type SimEvent } from '@core/index';
import { describe, expect, it } from 'vitest';
import { CLEANSE_COOLDOWN, CleanseClock } from './cleanse-clock';
import { comboCutFadeOf } from './combo-cut';
import { CUT_BAND_KEY } from './cut-numbers';

const cast = (sourceId: number): SimEvent => ({ tick: 1, sourceId, kind: SimEventKind.cleanse, seq: 0, element: 2, team: 0, cleared: 1 });

describe('CleanseClock.sync boundaries (mutation probes)', () => {
  it('keeps a cooldown when sync repeats at the same tick (only a strictly earlier tick clears)', () => {
    const c = new CleanseClock();
    c.sync(1, 50);
    c.consume([cast(3)], 50);
    c.sync(1, 50);
    expect(c.leftIn(3, 50)).toBe(CLEANSE_COOLDOWN);
  });
  it('clears on any round change, including a lower round number', () => {
    const c = new CleanseClock();
    c.sync(3, 10);
    c.consume([cast(3)], 10);
    c.sync(2, 20);
    expect(c.leftIn(3, 20)).toBe(0);
  });
});

describe('comboCutFadeOf box maths (mutation probes)', () => {
  const reg = { get: (k: string) => (k === CUT_BAND_KEY ? { top: 200, bottom: 280 } : undefined) };
  it('computes the box bottom as top + displayHeight, so a chip ending at band.top stays visible', () => {
    // top = 150 - 0 * 50 = 150; bottom = 200: touches the band, no overlap
    expect(comboCutFadeOf(reg, 150, 0, 50)).toBe(1);
    expect(comboCutFadeOf(reg, 151, 0, 50)).toBe(0);
  });
  it('honours originY when deriving the top', () => {
    // origin 0.5, height 40, y 230: box 210..250 overlaps
    expect(comboCutFadeOf(reg, 230, 0.5, 40)).toBe(0);
    // y 130: box 110..150 clear
    expect(comboCutFadeOf(reg, 130, 0.5, 40)).toBe(1);
  });
});
