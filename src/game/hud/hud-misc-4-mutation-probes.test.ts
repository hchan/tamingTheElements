import { METER_BAR, METER_BARS } from '@core/menu-index';
import { describe, expect, it } from 'vitest';
import { CancelWindowTracker, cancelWindowText, CLOSED_WINDOW } from './cancel-window';
import { castLockOf } from './cast-lock';
import { chipHiddenByCut } from './combo-cut';
import { cutNumberFade, CUT_NUMBER_ALPHA } from './cut-numbers';
import { hitTierLine, hitTierWord } from './hit-tier-label';
import { lift, overlap, slide, type AvoidRect } from './avoid-rects';
import { fillPercent, meterBarsOf, meterCaption, meterFlashAlpha, meterLabel, meterLabelY, meterSegments, meterX, METER_W, readyGlow, SEGMENT_GAP, SEGMENT_W } from './meter-math';
import { ceilSecs, stunSecs, stunWord } from './stun-secs';

describe('meter-math (mutation probes)', () => {
  it('meterBarsOf floors per bar and caps at METER_BARS', () => {
    expect(meterBarsOf(METER_BAR - 1)).toBe(0);
    expect(meterBarsOf(METER_BAR)).toBe(1);
    expect(meterBarsOf(METER_BAR * (METER_BARS + 2))).toBe(METER_BARS);
  });
  it('meterLabel: percent of the first bar at 0 bars, bar count after, "N MAX" when full', () => {
    expect(meterLabel(METER_BAR / 2)).toBe('50%');
    expect(meterLabel(METER_BAR)).toBe('1');
    expect(meterLabel(METER_BAR * METER_BARS)).toBe(`${String(METER_BARS)} MAX`);
  });
  it('fillPercent clamps both ends and rounds down', () => {
    expect(fillPercent(-5, 100)).toBe(0);
    expect(fillPercent(250, 100)).toBe(100);
    expect(fillPercent(1, 3)).toBe(33);
  });
  it('meterCaption: SUPER prefix, tight drops it, READY once full', () => {
    expect(meterCaption(METER_BAR, false)).toBe('SUPER 1');
    expect(meterCaption(METER_BAR, true)).toBe('1');
    expect(meterCaption(METER_BAR * METER_BARS, false)).toBe('SUPER READY');
    expect(meterCaption(METER_BAR * METER_BARS, true)).toBe('READY');
  });
  it('meterLabelY lifts above the chips by 2 + 3 px and never above the floor', () => {
    expect(meterLabelY(100, 10, 200, 0)).toBe(100);
    expect(meterLabelY(100, 10, 100, 0)).toBe(100 - 2 - 3 - 5);
    expect(meterLabelY(100, 10, 100, 95)).toBe(100);
  });
  it('meterX puts team 0 left of the inner edge and team 1 at it', () => {
    expect(meterX(0, 500)).toBe(500 - METER_W);
    expect(meterX(1, 500)).toBe(500);
  });
  it('meterSegments fills left to right, floors the fill and marks only whole bars full', () => {
    const s = meterSegments(METER_BAR + METER_BAR / 2, 10);
    expect(s).toHaveLength(METER_BARS);
    expect(s[0]).toEqual({ x: 10, fill: SEGMENT_W, full: true });
    expect(s[1]).toEqual({ x: 10 + SEGMENT_W + SEGMENT_GAP, fill: Math.floor(SEGMENT_W / 2), full: false });
    expect(s[2]?.fill).toBe(0);
  });
  it('meterFlashAlpha dims for the second half of each second, only when full and not reduced', () => {
    const full = METER_BAR * METER_BARS;
    expect(meterFlashAlpha({ value: full, full: 499 }, false)).toBe(1);
    expect(meterFlashAlpha({ value: full, full: 500 }, false)).toBe(0.35);
    expect(meterFlashAlpha({ value: full, full: 1000 }, false)).toBe(1);
    expect(meterFlashAlpha({ value: full, full: 500 }, true)).toBe(1);
    expect(meterFlashAlpha({ value: full - 1, full: 500 }, false)).toBe(1);
  });
  it('readyGlow breathes 0.75 to 1 over 1200 ms', () => {
    expect(readyGlow(0, false)).toBe(0.75);
    expect(readyGlow(600, false)).toBe(1);
    expect(readyGlow(900, false)).toBe(0.875);
    expect(readyGlow(300, true)).toBe(1);
  });
});

describe('stun-secs (mutation probes)', () => {
  it('stunSecs rounds up to a tenth, non-finite and negative read 0.0s', () => {
    expect(stunSecs(1)).toBe('0.1s');
    expect(stunSecs(6)).toBe('0.2s');
    expect(stunSecs(50)).toBe('1.0s');
    expect(stunSecs(-4)).toBe('0.0s');
    expect(stunSecs(NaN)).toBe('0.0s');
  });
  it('stunWord adds the time only for a positive stun', () => {
    expect(stunWord('STUN', 0)).toBe('STUN');
    expect(stunWord('STUN', 1)).toBe('STUN 0.1s');
  });
  it('ceilSecs rounds up, floors at 0 and maps non-finite to 0', () => {
    expect(ceilSecs(1)).toBe(1);
    expect(ceilSecs(50)).toBe(1);
    expect(ceilSecs(51)).toBe(2);
    expect(ceilSecs(-10)).toBe(0);
    expect(ceilSecs(Infinity)).toBe(0);
  });
});

describe('cast-lock and hit-tier (mutation probes)', () => {
  it('castLockOf caps the fraction at 1 and refuses a spent or zero-total silence', () => {
    expect(castLockOf(10, 5)?.fraction).toBe(1);
    expect(castLockOf(5, 10)?.fraction).toBe(0.5);
    expect(castLockOf(0, 10)).toBeUndefined();
    expect(castLockOf(5, 0)).toBeUndefined();
    expect(castLockOf(5, 10)?.label).toBe('SILENCED 0.1s');
  });
  it('hitTierWord truncates and clamps to the four tiers', () => {
    expect(hitTierWord(0)).toBe('Light');
    expect(hitTierWord(2.9)).toBe('Heavy');
    expect(hitTierWord(3)).toBe('Super');
    expect(hitTierWord(99)).toBe('Super');
    expect(hitTierWord(-3)).toBe('Light');
    expect(hitTierWord(NaN)).toBe('Light');
  });
  it('hitTierLine rounds the stun up to a tenth and omits zero stun', () => {
    expect(hitTierLine(2)).toBe('Heavy hit');
    expect(hitTierLine(2, 0)).toBe('Heavy hit');
    expect(hitTierLine(2, 1)).toBe('Heavy hit, stun 0.1s');
    expect(hitTierLine(2, 6)).toBe('Heavy hit, stun 0.2s');
  });
});

describe('cancel-window (mutation probes)', () => {
  it('stays open on the last tick (left 0) and closes one tick later', () => {
    const t = new CancelWindowTracker(10);
    t.update(0, 100, 1);
    expect(t.update(0, 110, 1)).toEqual({ open: true, left: 0, fraction: 0 });
    expect(t.update(0, 111, 1)).toBe(CLOSED_WINDOW);
  });
  it('a restart at the same count after a 0 re-opens, a combo going up re-arms, teams are independent', () => {
    const t = new CancelWindowTracker(10);
    t.update(0, 0, 1);
    expect(t.update(0, 8, 2).left).toBe(10);
    expect(t.update(1, 8, 0)).toBe(CLOSED_WINDOW);
    expect(t.update(0, 9, 0)).toBe(CLOSED_WINDOW);
    expect(t.update(0, 20, 1)).toEqual({ open: true, left: 10, fraction: 1 });
    expect(t.update(0, 25, 1).fraction).toBe(0.5);
  });
  it('a zero-length window has fraction 0 and reset closes it', () => {
    const t = new CancelWindowTracker(0);
    expect(t.update(0, 5, 1)).toEqual({ open: true, left: 0, fraction: 0 });
    t.reset();
    expect(t.update(0, 5, 0)).toBe(CLOSED_WINDOW);
  });
  it('cancelWindowText', () => {
    expect(cancelWindowText({ open: true, left: 7, fraction: 1 })).toBe('Cancel 7');
    expect(cancelWindowText(CLOSED_WINDOW)).toBe('');
  });
});

describe('cut fades (mutation probes)', () => {
  const band = { top: 100, bottom: 200 };
  it('cutNumberFade: touching rows do not overlap, a one-px overlap fades', () => {
    expect(cutNumberFade(band, 50, 100)).toBe(1);
    expect(cutNumberFade(band, 200, 250)).toBe(1);
    expect(cutNumberFade(band, 50, 101)).toBe(CUT_NUMBER_ALPHA);
    expect(cutNumberFade(band, 199, 250)).toBe(CUT_NUMBER_ALPHA);
    expect(cutNumberFade(undefined, 150, 160)).toBe(1);
  });
  it('chipHiddenByCut uses y..y+h and is false without a band', () => {
    const r = { get: () => band };
    expect(chipHiddenByCut(r, 60, 40)).toBe(false);
    expect(chipHiddenByCut(r, 200, 10)).toBe(false);
    expect(chipHiddenByCut(r, 199, 10)).toBe(true);
    expect(chipHiddenByCut(r, 60, 41)).toBe(true);
    expect(chipHiddenByCut({ get: () => undefined }, 150, 10)).toBe(false);
  });
});

describe('avoid-rects (mutation probes)', () => {
  const r: AvoidRect = { x: 100, y: 100, w: 50, h: 50 };
  it('overlap: exactly gap apart is clear on every side, one px less overlaps', () => {
    expect(overlap(80, 125, 10, 10, r, 10)).toBe(false);
    expect(overlap(81, 125, 10, 10, r, 10)).toBe(true);
    expect(overlap(170, 125, 10, 10, r, 10)).toBe(false);
    expect(overlap(169, 125, 10, 10, r, 10)).toBe(true);
    expect(overlap(125, 100, 10, 10, r, 0)).toBe(false);
    expect(overlap(125, 101, 10, 10, r, 0)).toBe(true);
    expect(overlap(125, 160, 10, 10, r, 0)).toBe(false);
    expect(overlap(125, 159, 10, 10, r, 0)).toBe(true);
  });
  it('lift moves the bottom to rect.y minus gap and ignores rects past count', () => {
    expect(lift(125, 140, 10, 10, [r], 1, 4)).toBe(96);
    expect(lift(125, 140, 10, 10, [r], 0, 4)).toBe(140);
  });
  it('slide picks the nearest clear side, honours the bounds and the slide limit', () => {
    expect(slide(110, 125, 10, 10, [r], 1, 0, 0, 1000, 500, 0, 110)).toBe(90);
    expect(slide(140, 125, 10, 10, [r], 1, 0, 0, 1000, 500, 0, 140)).toBe(160);
    expect(slide(110, 125, 10, 10, [r], 1, 0, 95, 1000, 500, 0, 110)).toBe(160);
    expect(slide(110, 125, 10, 10, [r], 1, 0, 0, 1000, 19, 0, 110)).toBe(110);
    expect(slide(110, 125, 10, 10, [r], 1, 0, 0, 1000, 20, 0, 110)).toBe(90);
  });
});
