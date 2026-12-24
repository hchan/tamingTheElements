import { describe, expect, it } from 'vitest';
import { LANDSCAPE_WINDOW, sweptSpan, type Rect, type Span } from './super-band';
import { superBandSlot } from './super-slot';
import { nameHalfWidth, portraitRect } from './super-layout';

/**
 * Pure replacement of tests/e2e/super-band.spec.ts: the band row picked for each of its five fighter placements (and a grid around them)
 * must stay inside the landscape window, clear every fighter's swept span when a clear slot exists, spare the caster when it cannot,
 * and keep portrait and title off the touch-control rects. Expected values are plain interval arithmetic written here, not the helpers' own.
 */
const FIGHTER_H = 150;
const ZOOM_PEAK = 1.15;
const CASTER_W = 3;
const touchControls: Rect[] = [
  { x0: 0, y0: 440, x1: 300, y1: 720 },
  { x0: 980, y0: 440, x1: 1280, y1: 720 },
];

/** The five e2e placements as [meY, foeY, clear slot expected]. */
const PLACES: readonly (readonly [string, number, number, boolean])[] = [
  ['default', 360, 360, true],
  ['close', 330, 350, true],
  ['foe-high', 460, 250, false],
  ['wall', 420, 380, false],
  ['caster-right', 360, 360, true],
];

/** Swept span written out by hand: rows move to spy + (r - spy) * z, padded 12 above and 24 below (independent of sweptSpan). */
const hand = (top: number, spy: number, w: number): Span => {
  const bottom = top + FIGHTER_H;
  const z = (r: number): number => spy + (r - spy) * ZOOM_PEAK;
  return { top: Math.floor(Math.min(top, z(top)) - 12), bottom: Math.ceil(Math.max(bottom, z(bottom)) + 24), w };
};
const spansFor = (meY: number, foeY: number): { caster: Span; foe: Span } => ({ caster: hand(meY, meY + 60, CASTER_W), foe: hand(foeY, meY + 60, 1) });
const crosses = (s: Span, y: number, ext: number): boolean => s.top < y + ext && y - ext < s.bottom;

describe('super band placement sweep (was super-band.spec.ts)', () => {
  it.each(PLACES)('%s: the band stays in the landscape window and clears the fighters when a slot exists', (_n, meY, foeY, clear) => {
    for (const side of [-1, 1] as const) {
      const { caster, foe } = spansFor(meY, foeY);
      const s = superBandSlot([caster, foe], [], side);
      expect(s.y - s.ext).toBeGreaterThanOrEqual(117);
      expect(s.y + s.ext).toBeLessThanOrEqual(603);
      if (clear) expect(s.cost).toBe(0);
      if (s.cost === 0) {
        expect(crosses(caster, s.y, s.ext)).toBe(false);
        expect(crosses(foe, s.y, s.ext)).toBe(false);
      } else {
        // blocked: the band crosses the foe, never the heavier caster
        expect(crosses(caster, s.y, s.ext)).toBe(false);
      }
    }
  });

  it('every pair on a grid of heights keeps the band in the window, and a zero cost means no span is crossed', () => {
    for (let meY = 200; meY <= 480; meY += 40) {
      for (let foeY = 200; foeY <= 480; foeY += 40) {
        const { caster, foe } = spansFor(meY, foeY);
        const s = superBandSlot([caster, foe], [], -1);
        expect(s.y - s.ext, `me ${String(meY)} foe ${String(foeY)}`).toBeGreaterThanOrEqual(LANDSCAPE_WINDOW.top);
        expect(s.y + s.ext, `me ${String(meY)} foe ${String(foeY)}`).toBeLessThanOrEqual(LANDSCAPE_WINDOW.bottom);
        if (s.cost === 0) for (const sp of [caster, foe]) expect(crosses(sp, s.y, s.ext), `me ${String(meY)} foe ${String(foeY)}`).toBe(false);
      }
    }
  });

  it('with touch controls the portrait and the title stay off every control rect', () => {
    for (const [, meY, foeY] of PLACES) {
      for (const side of [-1, 1] as const) {
        const { caster, foe } = spansFor(meY, foeY);
        const s = superBandSlot([caster, foe], touchControls, side);
        if (s.side !== 0) {
          const p = portraitRect(s.side, s.y, s.k);
          for (const a of touchControls) expect(p.x0 < a.x1 && a.x0 < p.x1 && p.y0 < a.y1 && a.y0 < p.y1).toBe(false);
        }
        const half = nameHalfWidth(s.y, s.ext, touchControls);
        for (const a of touchControls) {
          if (a.y1 <= s.y - s.ext || a.y0 >= s.y + s.ext) continue; // the band does not reach this control
          expect(640 - half < a.x1 && a.x0 < 640 + half).toBe(false);
        }
      }
    }
  });

  it('sweptSpan agrees with the hand-written span on the placements', () => {
    for (const [, meY, foeY] of PLACES) {
      expect(sweptSpan(meY, meY + FIGHTER_H, meY + 60, ZOOM_PEAK, CASTER_W)).toEqual(spansFor(meY, foeY).caster);
      expect(sweptSpan(foeY, foeY + FIGHTER_H, meY + 60, ZOOM_PEAK, 1)).toEqual(spansFor(meY, foeY).foe);
    }
  });

  it('fighters filling the top push the band down but never below row 603', () => {
    const s = superBandSlot([{ top: 100, bottom: 500, w: 1 }], [], 1);
    expect(s.cost).toBe(0);
    expect(s.y - s.ext).toBeGreaterThanOrEqual(500);
    expect(s.y + s.ext).toBeLessThanOrEqual(603);
  });

  it('a control in the band rows narrows the title to stay 12 px clear of it', () => {
    const rect: Rect = { x0: 900, y0: 150, x1: 1100, y1: 250 };
    const s = superBandSlot([], [rect], 1);
    expect(s.y).toBe(200);
    expect(640 + nameHalfWidth(s.y, s.ext, [rect])).toBeLessThanOrEqual(900 - 12);
  });
});
