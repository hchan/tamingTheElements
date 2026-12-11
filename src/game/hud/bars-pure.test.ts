import { describe, expect, it } from 'vitest';
import { BAR_LINE, BAR_LINE_MAX, BENCH_LINE, BENCH_LINE_MAX, BENCH_SPRITE, HUD_HEIGHT, HUD_WIDTH, barFill, benchBar, clampFraction, elementCue, elementGlyph, fillSegments, fraction, mainBar, shade, sideOffset } from './bars';

describe('fraction', () => {
  it('is value over max, clamped to 0..1', () => {
    expect(fraction(50, 200)).toBe(0.25);
    expect(fraction(300, 200)).toBe(1);
    expect(fraction(-5, 200)).toBe(0);
    expect(fraction(150, 100)).toBe(1);
    expect(fraction(-5, 100)).toBe(0);
    expect(fraction(50, 100)).toBe(0.5);
    expect(fraction(1, 0)).toBe(0);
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

describe('HUD bar geometry invariants', () => {
  it('keeps every line width positive and each line no wider than its max', () => {
    expect(BAR_LINE).toBeGreaterThan(0);
    expect(BENCH_LINE).toBeGreaterThan(0);
    expect(BAR_LINE).toBeLessThanOrEqual(BAR_LINE_MAX);
    expect(BENCH_LINE).toBeLessThanOrEqual(BENCH_LINE_MAX);
    expect(BENCH_LINE_MAX).toBeLessThan(BAR_LINE_MAX);
  });

  it('has a positive bench sprite and two bench rows that fit inside the HUD height below the main bar', () => {
    expect(BENCH_SPRITE).toBeGreaterThan(0);
    for (const i of [0, 1]) {
      const g = benchBar(0, i);
      expect(g.y + g.lineMax / 2).toBeLessThanOrEqual(HUD_HEIGHT);
      expect(g.y).toBeGreaterThanOrEqual(mainBar(0).y + BAR_LINE);
    }
  });

  it('gives main and bench bars a positive length that fits inside the canvas width for both teams', () => {
    for (const team of [0, 1]) {
      const x = sideOffset(team);
      for (const g of [mainBar(x), benchBar(x, 0), benchBar(x, 1)]) {
        expect(g.maxX).toBeGreaterThan(g.minX);
        expect(g.minX - g.lineMax / 2).toBeGreaterThanOrEqual(0);
        expect(g.maxX + g.lineMax / 2).toBeLessThanOrEqual(HUD_WIDTH);
        expect(g.line).toBeLessThanOrEqual(g.lineMax);
      }
    }
  });

  it('keeps each side inside its own half and bench bars ending where the main bar ends', () => {
    expect(mainBar(0).maxX).toBeLessThanOrEqual(HUD_WIDTH / 2);
    expect(mainBar(sideOffset(1)).minX).toBeGreaterThanOrEqual(HUD_WIDTH / 2);
    expect(benchBar(0, 0).maxX).toBe(mainBar(0).maxX);
    expect(benchBar(0, 0).minX).toBeGreaterThan(HUD_HEIGHT * 2);
  });
});

describe('clampFraction', () => {
  it('counts NaN as full and clamps to 0..1', () => {
    expect(clampFraction(Number.NaN)).toBe(1);
    expect(clampFraction(-1)).toBe(0);
    expect(clampFraction(2)).toBe(1);
    expect(clampFraction(0.4)).toBe(0.4);
  });
});
