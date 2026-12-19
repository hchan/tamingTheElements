import { describe, expect, it } from 'vitest';
import {
  boxOfSlug, drawnExtraOfSlug, sizeDamagePm, sizeHeightPx, sizeLifePm, sizeOfSlug, sizeRootPm, sizeSpeedPm, sizeWeightPm,
  sizeWidthPx,
} from './size';

describe('size exact (1218bo)', () => {
  it('sizeOfSlug defaults and values', () => {
    expect(sizeOfSlug('nobody')).toBe(100);
    expect(sizeOfSlug('rokcore')).toBe(200);
    expect(sizeOfSlug('zephra')).toBe(60);
    expect(sizeOfSlug('ishimi')).toBe(150);
  });
  it('life curve', () => {
    expect(sizeLifePm(100)).toBe(1000);
    expect(sizeLifePm(200)).toBe(1450);
    expect(sizeLifePm(150)).toBe(1225);
    expect(sizeLifePm(60)).toBe(820);
    expect(sizeLifePm(101)).toBe(1004);
  });
  it('damage curve with floor division', () => {
    expect(sizeDamagePm(100)).toBe(1000);
    expect(sizeDamagePm(200)).toBe(1120);
    expect(sizeDamagePm(60)).toBe(952);
    expect(sizeDamagePm(101)).toBe(1001);
  });
  it('weight curve', () => {
    expect(sizeWeightPm(100)).toBe(1000);
    expect(sizeWeightPm(200)).toBe(1600);
    expect(sizeWeightPm(60)).toBe(760);
    expect(sizeWeightPm(101)).toBe(1006);
  });
  it('speed curve and floor', () => {
    expect(sizeSpeedPm(100)).toBe(1000);
    expect(sizeSpeedPm(200)).toBe(720);
    expect(sizeSpeedPm(60)).toBe(1112);
    expect(sizeSpeedPm(400)).toBe(300);
    expect(sizeSpeedPm(300)).toBe(440);
  });
  it('root curve and floor', () => {
    expect(sizeRootPm(100)).toBe(1000);
    expect(sizeRootPm(200)).toBe(750);
    expect(sizeRootPm(60)).toBe(1100);
    expect(sizeRootPm(400)).toBe(400);
  });
  it('width and height px', () => {
    expect(sizeWidthPx(100)).toBe(80);
    expect(sizeHeightPx(100)).toBe(80);
    expect(sizeWidthPx(200)).toBe(160);
    expect(sizeHeightPx(150)).toBe(120);
    expect(sizeWidthPx(111)).toBe(88);
    expect(sizeHeightPx(111)).toBe(88);
  });
  it('boxOfSlug uses the custom box and size', () => {
    expect(boxOfSlug('nobody')).toEqual([80, 80]);
    expect(boxOfSlug('hyalia')).toEqual([100, 160]);
    expect(boxOfSlug('ouroth')).toEqual([200, 90]);
    expect(boxOfSlug('rokcore')).toEqual([160, 160]);
    expect(boxOfSlug('abyssor')).toEqual([136, 136]);
  });
  it('drawnExtraOfSlug', () => {
    expect(drawnExtraOfSlug('ouroth')).toBe(35);
    expect(drawnExtraOfSlug('curomo')).toBe(19);
    expect(drawnExtraOfSlug('quarrak')).toBe(0);
  });
});
