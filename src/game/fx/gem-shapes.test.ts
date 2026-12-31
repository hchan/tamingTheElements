import { describe, expect, it } from 'vitest';
import { DEBRIS_SHAPES, ELEMENT_DEBRIS, GEM_ELEMENTS, GEM_GLOW_STEADY, debrisOutline, drawGem, gemGlowAlpha, gemOutline } from './gem-shapes';
import { recordGfx } from './record-gfx-testkit';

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
      // The first path is the outline (facets and grain follow it).
      const first = ops.slice(0, ops.indexOf('close') + 1);
      expect(first.filter((o) => o === 'M')).toHaveLength(1);
      expect(first.filter((o) => o === 'L')).toHaveLength(n - 1);
    }
  });

  it.each(GEM_ELEMENTS)('the %s gem is a muted cut stone on a dark bed, not one flat bright shape', (element) => {
    const r = recordGfx();
    drawGem(r.gfx, element, 400, 300, 32, 30, false);
    const fills: number[] = [];
    for (const { fn, args } of r.calls) {
      if (fn !== 'fillStyle' && fn !== 'lineStyle') continue;
      const color = Number(fn === 'fillStyle' ? args[0] : args[1]);
      const rgb = [(color >> 16) & 255, (color >> 8) & 255, color & 255];
      expect((Math.max(...rgb) - Math.min(...rgb)) / Math.max(1, ...rgb), color.toString(16)).toBeLessThanOrEqual(0.65);
      if (fn === 'fillStyle') fills.push(color);
    }
    expect(new Set(fills).size).toBeGreaterThanOrEqual(3); // bed, lit face, shaded face
    expect(Math.min(...fills.map((c) => Math.max((c >> 16) & 255, (c >> 8) & 255, c & 255)))).toBeLessThan(40); // the dark bed
    expect(r.calls.filter((c) => c.fn === 'fillPath').length).toBeGreaterThanOrEqual(gemOutline(element, 0, 0, 1).length + 1);
  });

  it('the earth stone is a lopsided stepped boulder on a flat base, unlike the other three', () => {
    const pts = gemOutline('earth', 0, 0, 10);
    for (const e of ['fire', 'water', 'air'] as const) expect(pts.length, e).not.toBe(gemOutline(e, 0, 0, 10).length);
    expect(pts.filter((p) => p.y === Math.max(...pts.map((q) => q.y)))).toHaveLength(2);
    // Not mirrored left to right: a symmetric two-peak outline reads as the missing-picture icon.
    const keys = new Set(pts.map((p) => `${String(p.x)},${String(p.y)}`));
    expect(pts.every((p) => keys.has(`${String(-p.x)},${String(p.y)}`))).toBe(false);
  });

  it.each([0, 60])('the earth stone has three flat lit facets and a short crack (tick %i)', (tick) => {
    const r = recordGfx();
    drawGem(r.gfx, 'earth', 400, 300, 32, tick, false);
    const fills = r.calls.filter((c) => c.fn === 'fillStyle').map((c) => Number((c.args as number[])[0]));
    for (const facet of [0xd2ae72, 0xa07c4a, 0x5c452a]) expect(fills, facet.toString(16)).toContain(facet);
    // The crack is the second-last stroke: a thin line that ends around the middle of the stone.
    const strokes = r.calls.map((c, i) => (c.fn === 'strokePath' ? i : -1)).filter((i) => i >= 0);
    const crack = r.calls.slice(0, strokes.at(-2));
    expect(crack.filter((c) => c.fn === 'lineStyle').at(-1)?.args).toEqual([1, 0x140e08, 0.9]);
    const end = crack.filter((c) => c.fn === 'lineTo').at(-1)?.args as number[];
    expect(end[1]).toBeLessThanOrEqual(300 + 32 * 0.2);
  });

  it('paints the same stone for the same place', () => {
    const paint = (): unknown => {
      const r = recordGfx();
      drawGem(r.gfx, 'water', 412, 318, 32, 30, false);
      return r.calls;
    };
    expect(paint()).toEqual(paint());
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
