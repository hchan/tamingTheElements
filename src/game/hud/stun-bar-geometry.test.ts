import { describe, expect, it } from 'vitest';
import type { StunBarView } from '../app/stun-bar-model';
import { BENCH_LINE, BENCH_SPRITE, HC_COLORS, HUD_HEIGHT, arcadeAvatar, benchBar, mainBar, sideOffset } from './bars';
import { STUN_BAR, stunBarGeometry, stunBarPaint, stunFillSegments, stunPulseAlpha } from './stun-bar-geometry';

interface Box { x0: number; y0: number; x1: number; y1: number }
const overlaps = (a: Box, b: Box): boolean => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const box = (r: { x: number; y: number; width: number; height: number }): Box => ({ x0: r.x, y0: r.y, x1: r.x + r.width, y1: r.y + r.height });
const view = (state: StunBarView['state'], fill: number): StunBarView => ({ state, fill, label: state });

describe('stunBarGeometry', () => {
  for (const team of [0, 1]) {
    it(`team ${String(team)} sits under the main bar with a gap, clear of bench bars, bench avatars and the avatar`, () => {
      const g = stunBarGeometry(team);
      const main = mainBar(sideOffset(team));
      const mainBox: Box = { x0: main.minX, x1: main.maxX, y0: main.y - main.lineMax / 2, y1: main.y + main.lineMax / 2 };
      const stun = box(g);
      expect(overlaps(stun, mainBox)).toBe(false);
      expect(g.y - mainBox.y1).toBeGreaterThanOrEqual(1);
      expect(stun.y1).toBeLessThanOrEqual(HUD_HEIGHT);
      for (let i = 0; i < 2; i++) {
        const b = benchBar(sideOffset(team), i);
        expect(overlaps(stun, { x0: b.minX, x1: b.maxX, y0: b.y - b.lineMax / 2, y1: b.y + b.lineMax / 2 })).toBe(false);
        const sx = b.minX - BENCH_SPRITE - BENCH_LINE;
        expect(overlaps(stun, { x0: sx, x1: sx + BENCH_SPRITE, y0: b.y - BENCH_LINE, y1: b.y - BENCH_LINE + BENCH_SPRITE })).toBe(false);
      }
      const a = arcadeAvatar(team);
      expect(overlaps(stun, { x0: a.x, x1: a.x + a.size, y0: a.y, y1: a.y + a.size })).toBe(false);
    });
  }

  it('mirrors between teams', () => {
    const a = stunBarGeometry(0);
    const b = stunBarGeometry(1);
    expect(b.y).toBe(a.y);
    expect(b.width).toBe(a.width);
    expect(b.x - a.x).toBe(sideOffset(1));
    expect(a.mirror).toBe(false);
    expect(b.mirror).toBe(true);
  });
});

describe('stunBarPaint', () => {
  it('fill width scales 0, 0.5, 1 of the track', () => {
    const w = stunBarGeometry(0).width;
    expect(stunBarPaint(view('building', 0), false)?.width).toBe(0);
    expect(stunBarPaint(view('building', 0.5), false)?.width).toBe(Math.round(w / 2));
    expect(stunBarPaint(view('building', 1), false)?.width).toBe(w);
  });

  it('hidden draws nothing', () => {
    expect(stunBarPaint(view('hidden', 0), false)).toBeNull();
    expect(stunBarPaint(view('hidden', 0), true)).toBeNull();
  });

  it('warning and dizzy differ in pattern, not only colour', () => {
    const w = stunBarPaint(view('warning', 0.8), false);
    const d = stunBarPaint(view('dizzy', 0.8), false);
    const b = stunBarPaint(view('building', 0.8), false);
    expect(new Set([w?.pattern, d?.pattern, b?.pattern]).size).toBe(3);
    expect(w?.dash).not.toBeNull();
    expect(w && stunFillSegments(w).length).toBeGreaterThan(1);
    expect(d && stunFillSegments(d)).toHaveLength(1);
    expect(stunPulseAlpha(0)).toBeLessThan(stunPulseAlpha(STUN_BAR.pulsePeriodTicks / 2));
  });

  it('high contrast uses HC_COLORS', () => {
    expect(stunBarPaint(view('building', 0.5), true)?.color).toBe(HC_COLORS.healthy);
    expect(stunBarPaint(view('warning', 0.8), true)?.color).toBe(HC_COLORS.hurt);
    expect(stunBarPaint(view('dizzy', 0.5), true)?.color).toBe(HC_COLORS.critical);
    expect(stunBarPaint(view('warning', 0.8), false)?.color).not.toBe(HC_COLORS.hurt);
  });
});

describe('stun bar mutation probes (mutation-probe-hud-ui-1216)', () => {
  it('clamps a fill above 1 to the full track', () => {
    expect(stunBarPaint(view('building', 2), false)?.width).toBe(stunBarPaint(view('building', 1), false)?.width);
  });
  it('the pulse floor is 0.45 and a negative tick wraps like its positive twin', () => {
    expect(stunPulseAlpha(0)).toBeCloseTo(0.45, 10);
    expect(stunPulseAlpha(-1)).toBeCloseTo(stunPulseAlpha(STUN_BAR.pulsePeriodTicks - 1), 10);
  });
});
