import { describe, expect, it } from 'vitest';
import { METER_BAR, METER_BARS } from '@core/index';
import {
  METER_INSET, METER_PULSE_MS, METER_W, SEGMENT_GAP, SEGMENT_W, fillPercent, meterBarsOf, meterCaption, meterFlashAlpha, meterLabel, meterLabelY, meterSegments, meterX,
  readyGlow, superRimLayers,
} from './meter-math';

describe('meter-math', () => {
  it('fillPercent clamps to 0..100 and rounds down', () => {
    expect([fillPercent(-5, 100), fillPercent(37, 100), fillPercent(150, 100), fillPercent(1, 3)]).toEqual([0, 37, 100, 33]);
  });

  it('counts full bars, capped at METER_BARS', () => {
    expect([0, METER_BAR - 1, METER_BAR, METER_BAR * 10].map(meterBarsOf)).toEqual([0, 0, 1, METER_BARS]);
  });

  it('labels the meter in words', () => {
    expect([0, 500, 1000, 3000].map(meterLabel)).toEqual(['0%', '50%', '1', '3 MAX']);
  });

  it('captions SUPER, shortened when tight', () => {
    expect(meterCaption(3000, false)).toBe('SUPER READY');
    expect(meterCaption(3000, true)).toBe('READY');
    expect(meterCaption(500, false)).toBe('SUPER 50%');
    expect(meterCaption(500, true)).toBe('50%');
    expect([meterCaption(3000, false, true), meterCaption(3000, true, true), meterCaption(2999, false, true)]).toEqual(['HOLD SUPER', 'HOLD', 'SUPER 2']);
  });

  it('places the meter on each side of the inner edge', () => {
    expect(meterX(0, 300)).toBe(300 - METER_INSET - METER_W);
    expect(meterX(1, 300)).toBe(300 + METER_INSET);
  });

  it('fills segments left to right', () => {
    const segs = meterSegments(1500, 10);
    expect(segs).toHaveLength(METER_BARS);
    expect(segs.map((s) => s.x)).toEqual([10, 10 + SEGMENT_W + SEGMENT_GAP, 10 + 2 * (SEGMENT_W + SEGMENT_GAP)]);
    expect(segs.map((s) => s.full)).toEqual([true, false, false]);
    expect(segs[1]?.fill).toBe(SEGMENT_W / 2);
    expect(segs[2]?.fill).toBe(0);
  });

  it('marks a segment full only at a whole bar', () => {
    expect(meterSegments(METER_BAR - 1, 0)[0]?.full).toBe(false);
    expect(meterSegments(METER_BAR, 0)[0]?.full).toBe(true);
  });

  it('pulses only a full meter, and not with reduced motion', () => {
    const full = { value: METER_BAR * METER_BARS, full: 0 };
    expect(meterFlashAlpha(full, false)).toBe(1);
    expect(meterFlashAlpha({ ...full, full: METER_PULSE_MS / 2 }, false)).toBe(0.35);
    expect(meterFlashAlpha({ ...full, full: METER_PULSE_MS / 2 }, true)).toBe(1);
    expect(meterFlashAlpha({ value: 10, full: METER_PULSE_MS / 2 }, false)).toBe(1);
  });

  it('lifts the label clear of the chips but not above the floor', () => {
    expect(meterLabelY(50, 10, 200, 0)).toBe(50);
    expect(meterLabelY(50, 20, 60, 0)).toBe(60 - 5 - 10);
    expect(meterLabelY(50, 40, 60, 30)).toBe(50);
  });

  it('breathes the ready glow between 0.75 and 1', () => {
    expect(readyGlow(0, true)).toBe(1);
    expect(readyGlow(0, false)).toBeCloseTo(0.75);
    expect(readyGlow(600, false)).toBeCloseTo(1);
  });

  it('scales the rim halo by the breath', () => {
    const { steady, halo } = superRimLayers(0.5);
    expect(steady).toEqual({ grow: 2, alpha: 0.95 });
    expect(halo.map((h) => h.grow)).toEqual([7, 5, 3]);
    expect(halo[0]?.alpha).toBeCloseTo(0.07);
    expect(superRimLayers(1).halo.map((h) => h.alpha)).toEqual([0.14, 0.24, 0.38]);
  });
});
