import { describe, expect, it } from 'vitest';
import { chipHiddenByCut, comboCutFade, comboCutFadeOf } from './combo-cut';
import { CUT_BAND_KEY } from './cut-numbers';

const band = { top: 200, bottom: 280 };

describe('comboCutFade', () => {
  it('hides a chip overlapping the cut band and keeps one clear of it', () => {
    expect(comboCutFade(band, 190, 230)).toBe(0);
    expect(comboCutFade(band, 100, 150)).toBe(1);
    expect(comboCutFade(band, 280, 320)).toBe(1);
  });
  it('keeps a chip whose bottom ends exactly at band.top visible, and hides it one unit lower', () => {
    expect(comboCutFade(band, 150, 200)).toBe(1);
    expect(comboCutFade(band, 150, 201)).toBe(0);
  });
  it('is 1 with no band', () => {
    expect(comboCutFade(undefined, 200, 240)).toBe(1);
  });
  it('hides a chip taller than the band that spans it', () => {
    expect(comboCutFade(band, 150, 330)).toBe(0);
  });
  it('reads the registry band and honours the text origin', () => {
    const r = { get: (k: string) => (k === CUT_BAND_KEY ? band : undefined) };
    expect(comboCutFadeOf(r, 290, 1, 60)).toBe(0); // origin bottom: box 230..290
    expect(comboCutFadeOf(r, 290, 0, 60)).toBe(1); // origin top: box 290..350
    expect(comboCutFadeOf({ get: () => undefined }, 290, 1, 60)).toBe(1);
    expect(comboCutFadeOf(r, 150, 0, 100)).toBe(0); // box 150..250 reaches into the band
  });
});

describe('chipHiddenByCut', () => {
  it('is true only for a status chip box overlapping the published band', () => {
    const r = { get: (k: string) => (k === CUT_BAND_KEY ? band : undefined) };
    expect(chipHiddenByCut(r, 190, 20)).toBe(true);
    expect(chipHiddenByCut(r, 100, 20)).toBe(false);
    expect(chipHiddenByCut({ get: () => undefined }, 190, 20)).toBe(false);
    expect(chipHiddenByCut(r, 150, 100)).toBe(true); // 150..250 spans the band's top edge
  });
});
