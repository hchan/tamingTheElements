import { describe, expect, it } from 'vitest';
import { KO_PUNCH_MS, KO_PUNCH_ZOOM, KO_WASH_MS, KO_WASH_PEAK, KO_WASH_RISE_MS, RING_MS, SUPER_FLASH_MS, SUPER_FLASH_PEAK, SUPER_NUMBER_MS, koPunchZoom, koWashStrength, lifeFraction, ringFrame, superFlashAlpha, superNumberFrame, superNumberSize } from './hit-feel';

describe('hit-feel literal values (audit 1218q)', () => {
  it('pins constants', () => {
    expect([KO_PUNCH_ZOOM, KO_PUNCH_MS, KO_WASH_MS, KO_WASH_PEAK, KO_WASH_RISE_MS, RING_MS, SUPER_FLASH_MS, SUPER_FLASH_PEAK, SUPER_NUMBER_MS]).toEqual([1.12, 700, 1100, 0.7, 120, 420, 150, 0.3, 900]);
  });
  it('koPunchZoom peaks at the midpoint', () => {
    expect(koPunchZoom(350, false)).toBeCloseTo(1.12, 12);
    expect(koPunchZoom(175, false)).toBeCloseTo(1.06, 12);
    expect(koPunchZoom(350, true)).toBe(1);
  });
  it('koWashStrength literal points', () => {
    expect(koWashStrength(60, false)).toBeCloseTo(0.35, 12);
    expect(koWashStrength(120, false)).toBeCloseTo(0.7, 12);
    expect(koWashStrength(610, false)).toBeCloseTo(0.7 * 0.25, 12);
  });
  it('ringFrame literal frames', () => {
    expect(ringFrame(0, 2)).toEqual({ radius: 12, alpha: 1, width: 5 });
    const f = ringFrame(210, 4);
    expect(f?.radius).toBeCloseTo(12 + 138 * 0.875, 12);
    expect(f?.alpha).toBeCloseTo(0.5 ** 1.5, 12);
    expect(f?.width).toBeCloseTo(3.5, 12);
    expect(ringFrame(210, 3)?.radius).toBeCloseTo(12 + 98 * 0.875, 12);
    expect(ringFrame(210, 2)?.radius).toBeCloseTo(12 + 68 * 0.875, 12);
    expect(ringFrame(420, 2)).toBeNull();
  });
  it('superNumberSize and lifeFraction', () => {
    expect([0, 0.15, 0.3, 0.9, -1].map(superNumberSize)).toEqual([44, 68, 92, 92, 44]);
    expect(lifeFraction(30, 200)).toBe(0.15);
    expect(lifeFraction(300, 200)).toBe(1);
    expect(lifeFraction(30, 0)).toBe(0.15);
  });
  it('superNumberFrame and flash alpha', () => {
    expect(superNumberFrame(0, false)).toEqual({ scale: 1, rise: 0, alpha: 1 });
    const m = superNumberFrame(70, false);
    expect(m?.scale).toBeCloseTo(1.45, 12);
    expect(superNumberFrame(540, true)).toEqual({ scale: 1, rise: 0, alpha: 1 });
    expect(superNumberFrame(720, true)?.alpha).toBeCloseTo(0.5, 12);
    expect(superNumberFrame(450, false)?.rise).toBeCloseTo(34.5, 12);
    expect(superFlashAlpha(0)).toBe(0.3);
    expect(superFlashAlpha(75)).toBeCloseTo(0.15, 12);
    expect(superFlashAlpha(150)).toBe(0);
  });
});
