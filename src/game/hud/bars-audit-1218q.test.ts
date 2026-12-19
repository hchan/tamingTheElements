import { describe, expect, it } from 'vitest';
import { BAR_LINE, BAR_LINE_MAX, BENCH_LINE, BENCH_LINE_MAX, BENCH_SPRITE, HUD_HEIGHT, HUD_WIDTH, arcadeAvatar, benchBar, criticalPulse, elementCue, lifeReadout, mainBar, regenLabel, regenPerSec, restCapPct, shade, sideOffset } from './bars';

describe('bars geometry exact values (audit 1218q)', () => {
  it('pins constants', () => {
    expect([HUD_WIDTH, HUD_HEIGHT, BAR_LINE, BAR_LINE_MAX, BENCH_SPRITE, BENCH_LINE_MAX, BENCH_LINE]).toEqual([1280, 100, 10, 11, 40, 7, 6]);
    expect([sideOffset(0), sideOffset(1)]).toEqual([0, 640]);
  });
  it('main bars', () => {
    expect(mainBar(0)).toEqual({ minX: 120, maxX: 560, y: 10, lineMax: 11, line: 10 });
    expect(mainBar(640)).toEqual({ minX: 760, maxX: 1200, y: 10, lineMax: 11, line: 10 });
  });
  it('bench rows step by 40 px', () => {
    expect(benchBar(0, 0)).toEqual({ minX: 246, maxX: 560, y: 26, lineMax: 7, line: 6 });
    expect(benchBar(0, 1).y).toBe(66);
    expect(benchBar(640, 2)).toEqual({ minX: 886, maxX: 1200, y: 106, lineMax: 7, line: 6 });
  });
  it('arcade avatar sits on the outer end', () => {
    expect(arcadeAvatar(0)).toEqual({ x: 84, y: 5, size: 32 });
    expect(arcadeAvatar(1)).toEqual({ x: 1204, y: 5, size: 32 });
  });
  it('shade scales and clamps channels', () => {
    expect(shade(0x808080, 0.5)).toBe(0x404040);
    expect(shade(0xff8000, 2)).toBe(0xffff00);
    expect(shade(0x102030, 0)).toBe(0);
  });
  it('criticalPulse triangle', () => {
    expect(criticalPulse(0, false)).toBeCloseTo(0.45, 12);
    expect(criticalPulse(175, false)).toBeCloseTo(0.725, 12);
    expect(criticalPulse(350, false)).toBeCloseTo(1, 12);
    expect(criticalPulse(525, false)).toBeCloseTo(0.725, 12);
    expect(criticalPulse(700, false)).toBeCloseTo(0.45, 12);
    expect(criticalPulse(123, true)).toBe(1);
  });
  it('regen and readout text', () => {
    expect(regenPerSec(365)).toBe(1.8);
    expect(regenPerSec(100)).toBe(0.5);
    expect(regenLabel({ dead: false, benched: true, hp: 10, restCap: 50, maxHp: 100 })).toBe('+0.5/s');
    expect(regenLabel({ dead: false, benched: true, hp: 50, restCap: 50, maxHp: 100 })).toBe('rested');
    expect(regenLabel({ dead: false, benched: false, hp: 50, restCap: 50, maxHp: 100 })).toBe('');
    expect(lifeReadout({ hp: 364.2, maxHp: 364.6 })).toBe('Life 365/365');
    expect(lifeReadout({ hp: -3, maxHp: 100 })).toBe('Life 0/100');
    expect(restCapPct({ restCap: 33, maxHp: 100 })).toBe(33);
    expect(restCapPct({ restCap: 1, maxHp: 3 })).toBe(33);
    expect(elementCue('fire')).toBe('▲ Fire');
  });
});
