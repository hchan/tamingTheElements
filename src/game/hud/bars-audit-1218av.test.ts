import { describe, expect, it } from 'vitest';
import { arcadeAvatar, barFill, benchBar, dashSegments, fraction, getHealthColor, grimHealthColor, healthCue, healthFill, mainBar } from './bars';

describe('bars exact values (1218av)', () => {
  it('pins legacy and grim health colours at the stops', () => {
    expect([1, 0.5, 0.25, 0].map(getHealthColor)).toEqual([65280, 16776960, 16744448, 16711680]);
    expect([0, 0.25, 0.5, 1].map(grimHealthColor)).toEqual([9055004, 9656618, 10192696, 6717498]);
    expect(healthFill(0.3, true)).toBe(15787074);
  });
  it('pins health cue thresholds and rounding', () => {
    expect(healthCue(0.25).text).toBe('25% LOW');
    expect(healthCue(0.49).text).toBe('49% HURT');
    expect(healthCue(0.5).text).toBe('50% OK');
    expect(healthCue(0.333)).toEqual({ state: 'hurt', label: 'HURT', dash: [16, 6], text: '34% HURT' });
  });
  it('pins dash segments and fractions', () => {
    expect(dashSegments(0, 40, [16, 6])).toEqual([[0, 16], [22, 38]]);
    expect(dashSegments(5, 5, null)).toEqual([]);
    expect(dashSegments(0, 10, null)).toEqual([[0, 10]]);
    expect([fraction(5, 0), fraction(150, 100)]).toEqual([0, 1]);
  });
  it('pins bar geometry and fills', () => {
    expect(mainBar(0)).toEqual({ minX: 120, maxX: 560, y: 10, lineMax: 11, line: 10 });
    expect(mainBar(640).minX).toBe(760);
    expect(arcadeAvatar(0)).toEqual({ x: 84, y: 5, size: 32 });
    expect(arcadeAvatar(1)).toEqual({ x: 1204, y: 5, size: 32 });
    expect(benchBar(0, 0)).toEqual({ minX: 246, maxX: 560, y: 26, lineMax: 7, line: 6 });
    expect(benchBar(640, 2).y).toBe(106);
    expect(barFill(mainBar(0), 50, 100, 75)).toEqual({ startX: 120, restX: 450, curX: 340, color: 16776960 });
    expect(barFill({ ...mainBar(640), mirror: true }, 50, 100, 75)).toEqual({ startX: 1200, restX: 870, curX: 980, color: 16776960 });
  });
});
