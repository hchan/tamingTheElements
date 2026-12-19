import { describe, expect, it } from 'vitest';
import {
  boxOfDef, boxOfSlug, drawnExtraOfSlug, sizeDamagePm, sizeHeightPx, sizeLifePm, sizeOfDef, sizeOfSlug, sizeRootPm, sizeSpeedPm, sizeWeightPm, sizeWidthPx,
} from './size';

describe('size audit 1218n', () => {
  it('curves at 200, 400 and 60 pin every coefficient and floor', () => {
    expect([sizeLifePm(200), sizeDamagePm(200), sizeWeightPm(200), sizeSpeedPm(200), sizeRootPm(200)]).toEqual([1450, 1120, 1600, 720, 750]);
    expect([sizeSpeedPm(400), sizeRootPm(400)]).toEqual([300, 400]);
    expect([sizeLifePm(60), sizeDamagePm(60), sizeWeightPm(60), sizeSpeedPm(60), sizeRootPm(60)]).toEqual([820, 952, 760, 1112, 1100]);
    expect(sizeLifePm(75)).toBe(887);
    expect([sizeDamagePm(99), sizeWeightPm(99), sizeLifePm(99)]).toEqual([998, 994, 995]);
    expect([sizeLifePm(100), sizeSpeedPm(100), sizeRootPm(100)]).toEqual([1000, 1000, 1000]);
  });
  it('pixel sizes floor and slugs resolve', () => {
    expect([sizeWidthPx(75), sizeHeightPx(75), sizeWidthPx(133), sizeHeightPx(133)]).toEqual([60, 60, 106, 106]);
    expect([sizeOfSlug('rokcore'), sizeOfSlug('zephra'), sizeOfSlug('nobody')]).toEqual([200, 60, 100]);
    expect(boxOfSlug('ouroth')).toEqual([200, 90]);
    expect(boxOfSlug('hyalia')).toEqual([100, 160]);
    expect(boxOfSlug('kindrel')).toEqual([56, 56]);
    expect(boxOfSlug('rokcore')).toEqual([160, 160]);
    expect(boxOfSlug('nobody')).toEqual([80, 80]);
  });
  it('def and drawn-extra fallbacks', () => {
    expect(sizeOfDef(-1)).toBe(100);
    expect(boxOfDef(99999)).toEqual([80, 80]);
    expect([drawnExtraOfSlug('brazgor'), drawnExtraOfSlug('ouroth'), drawnExtraOfSlug('nobody')]).toEqual([22, 35, 0]);
  });
});
