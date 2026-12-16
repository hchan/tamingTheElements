import { describe, expect, it } from 'vitest';
import { DEBRIS_SHAPES, ELEMENT_DEBRIS, GEM_ELEMENTS, GEM_GLOW_STEADY, debrisOutline, drawGem, gemGlowAlpha, gemOutline } from './gem-shapes';

describe('gem shapes', () => {
  it('the four outlines differ in vertex structure', () => {
    const sigs = GEM_ELEMENTS.map((e) => JSON.stringify(gemOutline(e, 0, 0, 10)));
    expect(new Set(sigs).size).toBe(4);
    const counts = GEM_ELEMENTS.map((e) => gemOutline(e, 0, 0, 10).length);
    expect(new Set(counts).size).toBeGreaterThanOrEqual(3);
  });

  it('is deterministic', () => {
    for (const e of GEM_ELEMENTS) expect(gemOutline(e, 5, 7, 12), e).toEqual(gemOutline(e, 5, 7, 12));
  });

  it('draws a closed path with the outline vertices', () => {
    for (const e of GEM_ELEMENTS) {
      const ops: string[] = [];
      const g = {
        fillStyle: () => ops.push('fill'),
        lineStyle: () => ops.push('line'),
        beginPath: () => ops.push('begin'),
        moveTo: () => ops.push('M'),
        lineTo: () => ops.push('L'),
        closePath: () => ops.push('close'),
        fillPath: () => ops.push('fillPath'),
        strokePath: () => ops.push('stroke'),
      };
      drawGem(g, e, 0, 0, 10, 0, false);
      const n = gemOutline(e, 0, 0, 10).length;
      expect(ops.filter((o) => o === 'M')).toHaveLength(1);
      expect(ops.filter((o) => o === 'L')).toHaveLength(n - 1);
      expect(ops.indexOf('close')).toBeGreaterThan(ops.lastIndexOf('L'));
    }
  });

  it('reduced motion gives a constant glow; otherwise it pulses', () => {
    const a = new Set([0, 17, 60, 99, 1000].map((t) => gemGlowAlpha(t, true)));
    expect([...a]).toEqual([GEM_GLOW_STEADY]);
    expect(new Set([0, 30, 60].map((t) => gemGlowAlpha(t, false))).size).toBe(3);
  });
});

describe('debris outlines', () => {
  it('each is a closed polygon of >= 3 distinct points', () => {
    for (const d of DEBRIS_SHAPES) {
      const pts = debrisOutline(d, 3, 4, 10);
      expect(pts.length).toBeGreaterThanOrEqual(3);
      expect(new Set(pts.map((p) => [p.x, p.y].join())).size).toBe(pts.length);
    }
  });

  it('none equals a gem outline', () => {
    const gems = GEM_ELEMENTS.map((e) => JSON.stringify(gemOutline(e, 3, 4, 10)));
    for (const d of DEBRIS_SHAPES) expect(gems, d).not.toContain(JSON.stringify(debrisOutline(d, 3, 4, 10)));
  });

  it('every element maps to at least one debris shape', () => {
    for (const e of GEM_ELEMENTS) expect(ELEMENT_DEBRIS[e].length, e).toBeGreaterThanOrEqual(1);
  });
});
