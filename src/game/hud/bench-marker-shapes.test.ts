import { describe, expect, it } from 'vitest';
import { benchMarkers } from './bench-support-markers';
import { layoutMarkerGlyphs } from './bench-marker-shapes';

const at = (a: readonly number[], k: number): number => a[k] ?? Number.NaN;
const chip = { x: 100, y: 50, size: 40 };

describe('layoutMarkerGlyphs', () => {
  const markers = benchMarkers(
    [
      { tick: 10, team: 0, slot: 1, kind: 'heal', amount: 20 },
      { tick: 10, team: 0, slot: 1, kind: 'cleanse', amount: 2 },
    ],
    0, 1, 20, true,
  );

  it('lays one glyph per marker in a row, in model order, with distinct shapes', () => {
    const g = layoutMarkerGlyphs(markers, chip, 5);
    expect(g.map((x) => x.kind)).toEqual(['heal', 'cleanse']);
    expect(at(g[1]?.points ?? [], 0) - at(g[0]?.points ?? [], 0)).toBeCloseTo(12);
    expect(g[0]?.points.length).not.toBe(g[1]?.points.length);
  });

  it('keeps every point inside the chip top-left area and carries alpha and scale', () => {
    const g = layoutMarkerGlyphs(markers, chip, 5);
    for (const glyph of g) for (let k = 0; k < glyph.points.length; k += 2) {
      expect(glyph.points[k]).toBeGreaterThanOrEqual(chip.x);
      expect(glyph.points[k + 1]).toBeGreaterThanOrEqual(chip.y);
    }
    const anim = layoutMarkerGlyphs(benchMarkers([{ tick: 10, team: 0, slot: 1, kind: 'boost', amount: 10 }], 0, 1, 10, false), chip, 5);
    expect(anim[0]?.alpha ?? 1).toBeLessThan(1);
  });

  it('draws nothing for no markers', () => {
    expect(layoutMarkerGlyphs([], chip, 5)).toEqual([]);
  });
});
