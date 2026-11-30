import { describe, expect, it } from 'vitest';
import { ELEMENT_IDLE_DEFAULTS } from '../platform/idle-look';
import type { Box } from '../views/hero-scale';
import { elementLines, airLines, earthLines, type LineCtx } from './idle-aura-lines';
import { LineKind, LINE_STRIDE, makeCtx } from './idle-aura-look';

const BIG: Box = { x: 100, y: 200, w: 60, h: 100 };
const G: LineCtx = { cap: 40, inten: 1, t: 30, s: 7, cx: 130, by: 300 };
const kinds = (l: Float32Array, n: number): number[] => Array.from({ length: n }, (_, i) => l[i * LINE_STRIDE + 5] as number);

describe('per-element line generators', () => {
  it('writes nothing for fire, water and void', () => {
    for (const el of ['fire', 'water', 'void'] as const) {
      const lines = new Float32Array(64 * LINE_STRIDE);
      expect(elementLines(el, ELEMENT_IDLE_DEFAULTS[el], BIG, makeCtx(), lines, 3, G, 2)).toBe(3);
    }
  });

  it('earth writes only cracks, from the start index', () => {
    const lines = new Float32Array(64 * LINE_STRIDE);
    const n = earthLines(makeCtx(), BIG, lines, 2, G);
    expect(n).toBeGreaterThan(2);
    expect(new Set(kinds(lines, n).slice(2))).toEqual(new Set([LineKind.crack]));
    expect(earthLines({ ...makeCtx(), noGround: true }, BIG, lines, 2, G)).toBe(2);
  });

  it('air writes bolt arcs only on a strike and respects the cap', () => {
    const lines = new Float32Array(64 * LINE_STRIDE);
    const look = { ...ELEMENT_IDLE_DEFAULTS.air, signature: 'none' as const };
    expect(airLines(look, BIG, { ...makeCtx(), strike: -1 }, lines, 0, G, 2)).toBe(0);
    const n = airLines(look, BIG, { ...makeCtx(), strike: 1 }, lines, 0, G, 2);
    expect(n).toBeGreaterThan(0);
    expect(new Set(kinds(lines, n))).toEqual(new Set([LineKind.arc]));
    expect(airLines(look, BIG, { ...makeCtx(), strike: 1 }, lines, 0, { ...G, cap: 3 }, 2)).toBe(3);
  });

  it('elementLines dispatches to the air and earth generators', () => {
    const a = new Float32Array(64 * LINE_STRIDE);
    const b = new Float32Array(64 * LINE_STRIDE);
    const c = { ...makeCtx(), strike: 2 };
    const na = elementLines('air', ELEMENT_IDLE_DEFAULTS.air, BIG, c, a, 0, G, 2);
    expect(na).toBe(airLines(ELEMENT_IDLE_DEFAULTS.air, BIG, c, b, 0, G, 2));
    expect(a).toEqual(b);
    expect(elementLines('earth', ELEMENT_IDLE_DEFAULTS.earth, BIG, c, a, 0, G, 2)).toBe(earthLines(c, BIG, b, 0, G));
  });
});
