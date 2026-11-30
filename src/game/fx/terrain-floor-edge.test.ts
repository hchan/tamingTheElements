import { describe, expect, it } from 'vitest';
import { EDGE_COLORS, EDGE_EXTRA_H, edgeColor } from './terrain-floor';

describe('terrain floor edge colour', () => {
  it('maps stages 1..4 to EDGE_COLORS[stage - 1]', () => {
    for (let s = 1; s <= 4; s++) expect(edgeColor(s)).toBe(EDGE_COLORS[s - 1]);
    expect(edgeColor(1)).toBe(0x211716);
    expect(edgeColor(4)).toBe(0x3b425a);
  });

  it('falls back to the stage 1 colour out of range', () => {
    for (const s of [0, 5, -1, 100, NaN]) expect(edgeColor(s)).toBe(0x211716);
  });

  it('has four distinct valid RGB entries', () => {
    expect(EDGE_COLORS).toHaveLength(4);
    expect(new Set(EDGE_COLORS).size).toBe(4);
    for (const c of EDGE_COLORS) {
      expect(c).toBeGreaterThanOrEqual(0);
      expect(c).toBeLessThanOrEqual(0xffffff);
    }
  });

  it('keeps the extra strip height (qa-r84 black strip)', () => {
    expect(EDGE_EXTRA_H).toBe(400);
  });
});
