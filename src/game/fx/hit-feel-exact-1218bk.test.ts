import { describe, expect, it } from 'vitest';
import {
  KO_PUNCH_MS, KO_PUNCH_ZOOM, KO_SPLIT_MS, KO_SPLIT_PEAK, KO_WASH_MS, KO_WASH_PEAK, KO_WASH_RISE_MS, POP_STAGGER_MAX, POP_STAGGER_PX,
  RING_MS, SUPER_FLASH_MS, SUPER_FLASH_PEAK, SUPER_FRACTION_FALLBACK, koPunchZoom, koSplitAmount, koWashStrength, lifeFraction,
  popStaggerY, ringFrame, superFlashAlpha, superNumberSize, tintTowardsWhite,
} from './hit-feel';

describe('hit-feel exact values (1218bk)', () => {
  it('KO punch zoom hits exactly the peak at mid-window and 1 on every edge', () => {
    expect(koPunchZoom(KO_PUNCH_MS / 2, false)).toBe(KO_PUNCH_ZOOM);
    expect(koPunchZoom(KO_PUNCH_MS / 4, false)).toBeCloseTo(1 + (KO_PUNCH_ZOOM - 1) / 2, 12);
    for (const age of [0, -5, KO_PUNCH_MS, KO_PUNCH_MS + 1, Number.NaN]) expect(koPunchZoom(age, false)).toBe(1);
    expect(koPunchZoom(KO_PUNCH_MS / 2, true)).toBe(1);
  });

  it('KO wash and split follow their rise then quadratic decay exactly', () => {
    expect(koWashStrength(KO_WASH_RISE_MS / 2, false)).toBeCloseTo(KO_WASH_PEAK / 2, 12);
    expect(koWashStrength(KO_WASH_RISE_MS, false)).toBe(KO_WASH_PEAK);
    expect(koWashStrength((KO_WASH_RISE_MS + KO_WASH_MS) / 2, false)).toBeCloseTo(KO_WASH_PEAK / 4, 12);
    expect(koWashStrength(KO_WASH_MS, false)).toBe(0);
    expect(koSplitAmount(KO_SPLIT_MS, false)).toBe(0);
    expect(koSplitAmount(KO_SPLIT_MS / 2, true)).toBe(0);
    expect(koSplitAmount(1, false)).toBeGreaterThan(0);
    expect(koSplitAmount(1, false)).toBeLessThan(KO_SPLIT_PEAK);
  });

  it('super number size and life fraction land on exact values', () => {
    expect(superNumberSize(0)).toBe(44);
    expect(superNumberSize(0.15)).toBe(68);
    expect(superNumberSize(0.3)).toBe(92);
    expect(superNumberSize(5)).toBe(92);
    expect(superNumberSize(-1)).toBe(44);
    expect(superNumberSize(Number.NaN)).toBe(44);
    expect(lifeFraction(50, 200)).toBe(0.25);
    expect(lifeFraction(500, 200)).toBe(1);
    expect(lifeFraction(10, undefined)).toBe(SUPER_FRACTION_FALLBACK);
    expect(lifeFraction(10, 0)).toBe(SUPER_FRACTION_FALLBACK);
  });

  it('flash, ring, stagger and tint boundaries are exact', () => {
    expect(superFlashAlpha(0)).toBe(SUPER_FLASH_PEAK);
    expect(superFlashAlpha(SUPER_FLASH_MS / 2)).toBeCloseTo(SUPER_FLASH_PEAK / 2, 12);
    expect(superFlashAlpha(SUPER_FLASH_MS)).toBe(0);
    expect(ringFrame(0, 2)).toEqual({ radius: 12, alpha: 1, width: 5 });
    expect(ringFrame(0, 4)?.width).toBe(7);
    expect(ringFrame(RING_MS, 2)).toBeNull();
    expect(popStaggerY(2)).toBe(-2 * POP_STAGGER_PX);
    expect(popStaggerY(99)).toBe(-POP_STAGGER_MAX * POP_STAGGER_PX);
    expect(Math.abs(popStaggerY(-3))).toBe(0);
    expect(tintTowardsWhite(0x000000, 1)).toBe(0xffffff);
    expect(tintTowardsWhite(0x000000, 0.5)).toBe(0x808080);
    expect(tintTowardsWhite(0xff0000, 0)).toBe(0xff0000);
  });
});
