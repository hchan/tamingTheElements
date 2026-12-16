import { describe, expect, it } from 'vitest';
import {
  DANGER_FLASH_TICKS, DANGER_STEADY_ALPHA, BRACKET_PX, bracketLen, dangerAlpha, dashBox, dashEdge,
} from '../game/fx/danger-zone';
import { SHAFTS, SHAFT_ALPHA, shaftAlpha, shaftX } from '../game/fx/earth-light';
import {
  coreFrame, lungeOffset, popFrame, popMerges, popNear, popSize, popStaggerY, poseHoldMs, recoilPose, ringFrame, ringReach,
  shakeBoost, streakFrame, superFlashAlpha, superNumberFrame, superNumberSize, tintTowardsWhite, NO_RECOIL, koSplitAmount,
} from '../game/fx/hit-feel';
import { ELEMENT_COLORS, STAGE_ELEMENTS } from '../game/fx/element-colors';

/** Mutation probes (mutation-probe-ui-hud-3-1216): exact values and boundaries the sibling tests only check by direction. */
describe('danger zone exact values', () => {
  it('alpha alternates 1 / 0.7 in blocks of three ticks', () => {
    expect([0, 2, 3, 5, 6, 9, 11].map((a) => dangerAlpha(a, false))).toEqual([1, 1, 0.7, 0.7, 1, 0.7, 0.7]);
    expect(dangerAlpha(DANGER_FLASH_TICKS - 1, false)).toBe(0.7);
    expect(dangerAlpha(DANGER_FLASH_TICKS, false)).toBe(DANGER_STEADY_ALPHA);
  });
  it('dashes are 14 long every 22 and the last is clipped to the edge', () => {
    expect(dashEdge(0, 5, 50, true)).toEqual([[0, 5, 14, 5], [22, 5, 36, 5], [44, 5, 50, 5]]);
    expect(dashEdge(3, 5, 22, false)).toEqual([[3, 5, 3, 19]]);
    expect(dashEdge(0, 0, 0, true)).toEqual([]);
  });
  it('dashBox emits top, bottom, left, right in order', () => {
    expect(dashBox(10, 20, 14, 14)).toEqual([[10, 20, 24, 20], [10, 34, 24, 34], [10, 20, 10, 34], [24, 20, 24, 34]]);
  });
  it('bracket length is the shorter side over three, clamped to 4..22', () => {
    expect(bracketLen(60, 90)).toBe(20);
    expect(bracketLen(90, 60)).toBe(20);
    expect(bracketLen(300, 300)).toBe(BRACKET_PX);
    expect(bracketLen(9, 9)).toBe(4);
  });
});

describe('earth light exact values', () => {
  it('shaft centres alternate 40 px left and right of an even spread', () => {
    expect(shaftX(0, 700)).toBe(Math.round(50 - 40));
    expect(shaftX(1, 700)).toBe(150 + 40);
    expect(shaftX(2, 700)).toBe(250 - 40);
    expect(SHAFTS).toBe(7);
  });
  it('shaft alpha follows a triangle wave per shaft period', () => {
    // i = 0: period 5200, offset 0; the peak is at half a period.
    expect(shaftAlpha(0, 0, false)).toBeCloseTo(SHAFT_ALPHA * 0.45, 9);
    expect(shaftAlpha(0, 2600, false)).toBeCloseTo(SHAFT_ALPHA, 9);
    expect(shaftAlpha(0, 1300, false)).toBeCloseTo(SHAFT_ALPHA * 0.725, 9);
    expect(shaftAlpha(0, 3900, false)).toBeCloseTo(SHAFT_ALPHA * 0.725, 9);
    // i = 1: period 6900, phase shifted by 977.
    expect(shaftAlpha(1, 6900 - 977, false)).toBeCloseTo(SHAFT_ALPHA * 0.45, 9);
    // i = 2: period 8600; negative time wraps.
    expect(shaftAlpha(2, -1954, false)).toBeCloseTo(SHAFT_ALPHA * 0.45, 9);
    // i = 3 uses the same period as i = 0.
    expect(shaftAlpha(3, 2600 - 3 * 977, false)).toBeCloseTo(SHAFT_ALPHA, 9);
  });
});

describe('hit-feel exact values', () => {
  it('ring reach steps 80, 110, 150 and the KO ring is thicker', () => {
    expect([ringReach(2), ringReach(3), ringReach(4)]).toEqual([80, 110, 150]);
    expect(ringFrame(0, 2)).toEqual({ radius: 12, alpha: 1, width: 5 });
    expect(ringFrame(0, 4)).toEqual({ radius: 12, alpha: 1, width: 7 });
    expect(ringFrame(0, 3)?.width).toBe(5);
    expect(ringFrame(210, 2)?.radius).toBeCloseTo(12 + 68 * 0.875, 9);
    expect(ringFrame(419.9, 2)?.width).toBe(1);
  });
  it('recoil holds full for the first fifth then springs back, signed by direction', () => {
    expect(recoilPose(0, 3, 1, false)).toEqual({ dx: 18, sx: 1 - 0.36, sy: 1 + 0.36 * 0.75 });
    expect(recoilPose(1, 0, -1, false).dx).toBe(-9);
    expect(recoilPose(1, 2, 1, false).dx).toBe(14);
    expect(recoilPose(2, 1, 1, false).dx).toBe(11);
    expect(recoilPose(6, 3, 1, false).dx).toBeCloseTo(18 * (1 - 0.4 / 0.8) ** 2, 9);
    expect(recoilPose(9, 0, 1, false).dx).toBeGreaterThan(0);
    expect(recoilPose(10, 3, 1, false)).toBe(NO_RECOIL);
    expect(recoilPose(-1, 3, 1, false)).toBe(NO_RECOIL);
    expect(recoilPose(2, 3, 1, true)).toBe(NO_RECOIL);
    expect(recoilPose(2, 99, 1, false).dx).toBe(18);
    expect(recoilPose(2, -5, 1, false).dx).toBe(9);
  });
  it('lunge steps 4, 5, 7, 9 px and ends at 8 ticks', () => {
    expect([0, 1, 2, 3].map((s) => lungeOffset(0, s, 1, false))).toEqual([4, 5, 7, 9]);
    expect(lungeOffset(1, 3, -1, false)).toBe(-9);
    expect(lungeOffset(4, 3, 1, false)).toBeCloseTo(9 * (1 - (0.5 - 0.25) / 0.75) ** 2, 9);
    expect(lungeOffset(3, 3, 1, false)).toBeCloseTo(9 * (1 - (0.375 - 0.25) / 0.75) ** 2, 9);
    expect(lungeOffset(7, 0, 1, false)).toBeGreaterThan(0);
    expect(lungeOffset(8, 3, 1, false)).toBe(0);
    expect(lungeOffset(1, 3, 1, true)).toBe(0);
    expect(lungeOffset(-1, 3, 1, false)).toBe(0);
  });
  it('pose hold, shake boost and pop size index and clamp by strength', () => {
    expect([0, 1, 2, 3, 9, -2].map((s) => poseHoldMs(s, false))).toEqual([70, 85, 100, 120, 120, 70]);
    expect(poseHoldMs(2, true)).toBe(0);
    expect(poseHoldMs(Number.NaN, false)).toBe(0);
    expect([0, 1, 2, 3, 9, -2].map(shakeBoost)).toEqual([1.5, 1.4, 1.25, 1, 1, 1.5]);
    expect(shakeBoost(Number.POSITIVE_INFINITY)).toBe(1);
    expect([0, 1, 2, 3, 7].map(popSize)).toEqual([38, 44, 52, 0, 0]);
    expect(popSize(Number.NaN)).toBe(0);
  });
  it('pop merge and stagger boundaries are strict', () => {
    expect(popMerges(0, 0, 0)).toBe(true);
    expect(popMerges(419, 109, -109)).toBe(true);
    expect(popMerges(420, 0, 0)).toBe(false);
    expect(popMerges(-1, 0, 0)).toBe(false);
    expect(popMerges(10, 110, 0)).toBe(false);
    expect(popMerges(10, 0, -110)).toBe(false);
    expect(popNear(109, 109)).toBe(true);
    expect(popNear(110, 0)).toBe(false);
    expect(popNear(0, 110)).toBe(false);
    expect([0, 1, 2, 3, 4, -1].map(popStaggerY)).toEqual([-0, -34, -68, -102, -102, -0]);
  });
  it('pop frame shrinks from 1.6x to 1x, holds, then fades', () => {
    expect(popFrame(0)).toEqual({ scale: 1.6, alpha: 1 });
    expect(popFrame(90)?.scale).toBeCloseTo(1, 9);
    expect(popFrame(45)?.scale).toBeCloseTo(1.6 - 0.6 * (1 - 0.5 ** 3), 9);
    expect(popFrame(399)?.alpha).toBe(1);
    expect(popFrame(520)?.alpha).toBeCloseTo(0.5, 9);
    expect(popFrame(640)).toBeNull();
    expect(popFrame(-1)).toBeNull();
  });
  it('streaks and core frames use exact reach and width', () => {
    expect(streakFrame(0, 0, 1)).toEqual({ from: 6, to: 6, width: 4.5, alpha: 1 });
    expect(streakFrame(0, 3, 0)?.width).toBeCloseTo(4.5 + 3 * 1.2, 9);
    const f = streakFrame(65, 2, 0);
    const reach = 104 * 0.7;
    const t = 0.25;
    const head = 1 - (1 - t * 2.2) ** 3;
    expect(f?.to).toBeCloseTo(6 + reach * head, 9);
    expect(f?.alpha).toBeCloseTo(0.75 ** 1.4, 9);
    expect(f?.from).toBeCloseTo(6 + reach * Math.min(t * t, head * 0.9), 9);
    expect(streakFrame(260, 2, 0)).toBeNull();
    expect(coreFrame(0, 0)).toEqual({ radius: 20, alpha: 1 });
    expect(coreFrame(0, 3)?.radius).toBe(44);
    expect(coreFrame(65, 1)?.radius).toBeCloseTo(26 * (1 - 0.45 * 0.5), 9);
    expect(coreFrame(130, 1)).toBeNull();
  });
  it('super number, flash and split frames hit exact points', () => {
    expect(superNumberSize(0)).toBe(44);
    expect(superNumberSize(0.15)).toBe(68);
    expect(superNumberSize(0.3)).toBe(92);
    expect(superNumberSize(5)).toBe(92);
    expect(superNumberSize(-1)).toBe(44);
    expect(superNumberFrame(0, false)).toEqual({ scale: 1, rise: 0, alpha: 1 });
    expect(superNumberFrame(70, false)?.scale).toBeCloseTo(1.45, 9);
    expect(superNumberFrame(140, false)?.scale).toBe(1);
    expect(superNumberFrame(540, true)).toEqual({ scale: 1, rise: 0, alpha: 1 });
    expect(superNumberFrame(720, false)?.alpha).toBeCloseTo(0.5, 9);
    expect(superNumberFrame(450, false)?.rise).toBeCloseTo(46 * (1 - 0.25), 9);
    expect(superNumberFrame(900, false)).toBeNull();
    expect(superFlashAlpha(0)).toBeCloseTo(0.3, 9);
    expect(superFlashAlpha(75)).toBeCloseTo(0.15, 9);
    expect(superFlashAlpha(150)).toBe(0);
    expect(superFlashAlpha(-1)).toBe(0);
    expect(koSplitAmount(20, false)).toBeCloseTo(0.0015, 9);
    expect(koSplitAmount(40, false)).toBeCloseTo(0.003, 9);
    expect(koSplitAmount(260, false)).toBe(0);
    expect(koSplitAmount(100, true)).toBe(0);
  });
  it('tints towards white by exact channels', () => {
    expect(tintTowardsWhite(0x000000, 0.5)).toBe(0x808080);
    expect(tintTowardsWhite(0xff7a1a, 0)).toBe(0xff7a1a);
    expect(tintTowardsWhite(0x102030, 1)).toBe(0xffffff);
    expect(tintTowardsWhite(0x102030, 5)).toBe(0xffffff);
    expect(tintTowardsWhite(0x102030, -3)).toBe(0x102030);
    expect(tintTowardsWhite(0x0000ff, 0.5)).toBe(0x8080ff);
  });
});

describe('element colours and stage order', () => {
  it('pins each element colour and the stage order', () => {
    expect(ELEMENT_COLORS).toEqual({ fire: 0xff7a1a, air: 0xc8f0ff, earth: 0xc89650, water: 0x3aa0ff, void: 0xc080ff });
    expect([...STAGE_ELEMENTS]).toEqual(['fire', 'water', 'earth', 'air']);
  });
});
