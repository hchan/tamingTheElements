import { describe, expect, it } from 'vitest';
import { SFX_KINDS, VOICES } from './element-sfx';

describe('element sfx voices exact values (audit 1218x)', () => {
  it('pins the layer count of every element and kind', () => {
    const counts = Object.fromEntries(Object.entries(VOICES).map(([el, v]) => [el, SFX_KINDS.map((k) => v[k].length)]));
    expect(counts).toEqual({ water: [1, 2, 2, 2, 3], fire: [2, 2, 2, 2, 2], air: [1, 2, 2, 2, 2], earth: [1, 2, 2, 2, 3], void: [1, 2, 2, 2, 2] });
  });
  it('pins the lead layer of each element click and the earth hit', () => {
    expect(VOICES.water.click[0]).toEqual([0, 1300, 700, 70, 0.3]);
    expect(VOICES.earth.click[0]).toEqual([0, 160, 90, 70, 0.5]);
    expect(VOICES.void.click[0]).toEqual([1, 220, 180, 80, 0.25]);
    expect(VOICES.earth.hit[1]).toEqual([0, 80, 35, 150, 0.55]);
    expect(VOICES.air.cast[1]?.[5]).toBe(200);
  });
  it('keeps the kind list in order', () => {
    expect([...SFX_KINDS]).toEqual(['click', 'confirm', 'cast', 'hit', 'cleanse']);
  });
});
