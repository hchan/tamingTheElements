import { describe, it, expect, vi } from 'vitest';
import { superBandSlot } from './super-slot';
import { BAND_K, LANDSCAPE_WINDOW, bandExt, sweptSpan, bandHidesWeather } from './super-band';
import { hex } from './color-css';
import { m, icon, CHIP_PLATE_ALPHA } from './terrain-chip-icons';

vi.mock('phaser', () => ({ default: {} }));

describe('superBandSlot', () => {
  it('with no fighters takes the biggest band on the preferred row at zero cost', () => {
    const s = superBandSlot([], [], 1);
    expect(s.cost).toBe(0);
    expect(s.k).toBe(BAND_K[0]);
    expect(s.y).toBe(LANDSCAPE_WINDOW.high);
    expect(s.ext).toBe(bandExt(s.k));
  });

  it('keeps the band inside the window', () => {
    const spans = [{ top: 100, bottom: 400, w: 3 }];
    const s = superBandSlot(spans, [], -1);
    expect(s.y - s.ext).toBeGreaterThanOrEqual(LANDSCAPE_WINDOW.top);
    expect(s.y + s.ext).toBeLessThanOrEqual(LANDSCAPE_WINDOW.bottom);
  });

  it('moves off a fighter sitting on the preferred row when a clear row exists', () => {
    const s = superBandSlot([{ top: 100, bottom: 300, w: 3 }], [], 1);
    expect(s.cost).toBe(0);
    expect(s.y - s.ext).toBeGreaterThanOrEqual(300);
  });
});

describe('super-band helpers', () => {
  it('sweptSpan widens a box by head and feet padding and the zoom', () => {
    const s = sweptSpan(300, 400, 350, 1, 2);
    expect(s).toEqual({ top: 288, bottom: 424, w: 2 });
    const z = sweptSpan(300, 400, 350, 2, 1);
    expect(z.top).toBeLessThan(s.top);
    expect(z.bottom).toBeGreaterThan(s.bottom);
  });

  it('bandHidesWeather is true only for a band reaching above the badge row', () => {
    expect(bandHidesWeather(200, 1)).toBe(true);
    expect(bandHidesWeather(500, 1)).toBe(false);
  });
});

describe('terrain-chip-icons', () => {
  it('hex pads to six digits', () => {
    expect(hex(0xff)).toBe('#0000ff');
    expect(hex(0xc89650)).toBe('#c89650');
  });

  it('m mutes a colour toward grey and darker', () => {
    expect(m(0x000000)).toBe(0);
    const out = m(0xff0000);
    expect((out >> 16) & 255).toBeLessThan(255);
    expect(CHIP_PLATE_ALPHA).toBeGreaterThan(0.9);
  });

  it('icon draws a shape for each of the four stages', () => {
    for (const stage of [1, 2, 3, 4]) {
      const g: Record<string, ReturnType<typeof vi.fn>> = {};
      for (const k of ['fillStyle', 'lineStyle', 'fillTriangle', 'fillCircle', 'fillRect', 'strokeRect', 'beginPath', 'moveTo', 'lineTo', 'strokePath']) {
        g[k] = vi.fn(() => g);
      }
      icon(g as never, stage, 10, 10);
      const drew = ['fillTriangle', 'fillRect', 'strokePath'].some((k) => (g[k]?.mock.calls.length ?? 0) > 0);
      expect(drew).toBe(true);
    }
  });
});
