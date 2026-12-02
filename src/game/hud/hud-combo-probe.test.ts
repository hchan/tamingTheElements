import { describe, expect, it } from 'vitest';
import { newPlaceOut, newPlaceState } from './combo-anchor';
import { benchChipCeil, comboProbeEntry, copyBox, coveredBy, textBox } from './hud-combo-probe';
import { chipBar, chipRect } from './slim-hud';

describe('textBox / copyBox', () => {
  it('returns the top-left from the origin and displayed size', () => {
    expect(textBox({ x: 100, y: 50, originX: 0.5, originY: 1, displayWidth: 40, displayHeight: 20 })).toEqual({ x: 80, y: 30, w: 40, h: 20 });
  });
  it('copyBox drops extra fields', () => {
    expect(copyBox({ x: 1, y: 2, w: 3, h: 4, extra: 9 } as { x: number; y: number; w: number; h: number })).toEqual({ x: 1, y: 2, w: 3, h: 4 });
  });
});

describe('coveredBy', () => {
  const card = [[{ x: 100, y: 100, w: 50, h: 50 }]];
  it('is true for a bottom-centre box overlapping a card', () => {
    expect(coveredBy(card, 125, 140, 20, 30)).toBe(true);
  });
  it('is false when clear and for no lists', () => {
    expect(coveredBy(card, 400, 400, 20, 30)).toBe(false);
    expect(coveredBy([], 125, 140, 20, 30)).toBe(false);
  });
});

describe('benchChipCeil', () => {
  it('pads the chip by 2 px and reaches down to the bar', () => {
    const got: number[] = [];
    benchChipCeil(0, 0, (x, y, w, h) => got.push(x, y, w, h));
    const r = chipRect(0, 0);
    const bar = chipBar(0, 0);
    expect(got).toEqual([r.x - 2, r.y - 2, r.size + 4, bar.y + bar.lineMax / 2 + 2 - (r.y - 2)]);
  });
});

describe('comboProbeEntry', () => {
  const box = { x: 1, y: 2, w: 3, h: 4 };
  const src = (mode: 'anchored' | 'band') => {
    const out = newPlaceOut();
    out.stuck = true;
    out.settled = false;
    out.targetX = 7;
    return comboProbeEntry({
      team: 1, combo: { hits: 5, live: true, anchored: true } as never, box, scale: 1.5, alpha: 0.5, mode, out, state: newPlaceState(),
      trace: { headX: 1, headY: 2, ax: 3, ay: 4, s: 2, baseX: 9, baseY: 8 }, lane: { x: 5, y: 6, w: 7, h: 8 }, numberH: 12, avoid: [box],
      frame: box, view: box, css: box,
    });
  };
  it('reports stuck and unsettled only in anchored mode', () => {
    expect(src('anchored')).toMatchObject({ stuck: true, settled: false, hits: 5, laneTop: 6, base: { x: 9, y: 8 }, target: { x: 7 }, x: 1, w: 3 });
    expect(src('band')).toMatchObject({ stuck: false, settled: true });
  });
});
