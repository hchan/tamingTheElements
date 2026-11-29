import { describe, expect, it } from 'vitest';
import { barFill, benchBar, elementCue, elementGlyph, fillSegments, fraction, mainBar, shade, sideOffset } from './bars';

describe('fraction', () => {
  it('is value over max, clamped to 0..1', () => {
    expect(fraction(50, 200)).toBe(0.25);
    expect(fraction(300, 200)).toBe(1);
    expect(fraction(-5, 200)).toBe(0);
  });

  it('is 0 when max is not positive', () => {
    expect(fraction(10, 0)).toBe(0);
    expect(fraction(10, -4)).toBe(0);
  });
});

describe('shade', () => {
  it('leaves a colour unchanged at factor 1 and blacks it at 0', () => {
    expect(shade(0x336699, 1)).toBe(0x336699);
    expect(shade(0x336699, 0)).toBe(0);
  });

  it('scales each channel and clamps at 255', () => {
    expect(shade(0x204080, 0.5)).toBe(0x102040);
    expect(shade(0x80c0ff, 2)).toBe(0xffffff);
  });
});

describe('elementGlyph', () => {
  it('gives each element its own shape and elementCue appends the capitalised name', () => {
    const els = ['fire', 'air', 'earth', 'water', 'void'] as const;
    expect(new Set(els.map(elementGlyph)).size).toBe(els.length);
    for (const e of els) expect(elementCue(e)).toBe(`${elementGlyph(e)} ${e.charAt(0).toUpperCase()}${e.slice(1)}`);
  });
});

describe('barFill mirror (P2 drains toward the outer edge)', () => {
  const g = { minX: 100, maxX: 200, y: 0, line: 8, lineMax: 10 };
  const rect = (f: ReturnType<typeof barFill>): [number, number] =>
    [Math.min(f.startX, f.curX), Math.max(f.startX, f.curX)];

  it('team 0 fills from minX rightward', () => {
    for (const [hp, w] of [[100, 100], [75, 75], [50, 50], [10, 10], [0, 0]] as const) {
      expect(rect(barFill(g, hp, 100, 100))).toEqual([100, 100 + w]);
    }
  });

  it('team 1 (mirror) is anchored at maxX and drains toward it', () => {
    const m = { ...g, mirror: true };
    for (const [hp, w] of [[100, 100], [75, 75], [50, 50], [10, 10], [0, 0]] as const) {
      const f = barFill(m, hp, 100, 100);
      expect(f.startX).toBe(200);
      expect(rect(f)).toEqual([200 - w, 200]);
    }
  });

  it('mirrors the rest cap and the dash segments', () => {
    const m = { ...g, mirror: true };
    const f = barFill(m, 50, 100, 80);
    expect(f.restX).toBe(120);
    expect(fillSegments(m, f, [10, 10])).toEqual([[190, 200], [170, 180], [150, 160]]);
    expect(fillSegments(g, barFill(g, 50, 100, 80), null)).toEqual([[100, 150]]);
  });
});

describe('Classic mainBar and benchBar stay left-anchored for both teams (legacy topHUD, PARITY U10)', () => {
  it('neither bar sets mirror, and the fill grows from minX on the right half too', () => {
    for (const team of [0, 1]) {
      const x = sideOffset(team);
      for (const g of [mainBar(x), benchBar(x, 0), benchBar(x, 2)]) {
        expect(g.mirror).toBeUndefined();
        const f = barFill(g, 50, 100, 100);
        expect(f.startX).toBe(g.minX);
        expect(f.curX).toBeGreaterThan(g.minX);
        expect(f.curX).toBeLessThan(g.maxX);
      }
    }
    expect(barFill(mainBar(sideOffset(1)), 50, 100, 100).curX).toBe(760 + 220);
  });
});
