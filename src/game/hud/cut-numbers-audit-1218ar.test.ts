import { describe, expect, it } from 'vitest';
import { CUT_BAND_KEY, cutNumberFade, cutNumberFadeOf, setCutBand } from './cut-numbers';

const band = { top: 120, bottom: 280 };

describe('cut-numbers audit 1218ar', () => {
  it('fades a box inside the band and a box swallowing it', () => {
    expect(cutNumberFade(band, 150, 170)).toBe(0.12);
    expect(cutNumberFade(band, 100, 300)).toBe(0.12);
  });
  it('does not fade a box one unit clear above or below', () => {
    expect(cutNumberFade(band, 60, 119)).toBe(1);
    expect(cutNumberFade(band, 281, 300)).toBe(1);
  });
  it('uses the tte.cutBand registry key and only that key', () => {
    expect(CUT_BAND_KEY).toBe('tte.cutBand');
    const asked: string[] = [];
    const r = { get: (k: string) => { asked.push(k); return band; } };
    expect(cutNumberFadeOf(r, 200, 210)).toBe(0.12);
    expect(asked).toEqual(['tte.cutBand']);
  });
  it('setCutBand writes exactly the two keys', () => {
    const writes: [string, unknown][] = [];
    setCutBand({ set: (k, v) => void writes.push([k, v]) }, band);
    expect(writes).toEqual([['tte.cut', true], ['tte.cutBand', band]]);
  });
});
