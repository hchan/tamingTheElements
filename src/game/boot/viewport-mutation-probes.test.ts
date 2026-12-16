import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { DEFAULT_RESOLUTION, phoneBoost, pickResolution, wideViewWidth } from './viewport';

describe('viewport mutation probes', () => {
  it('pickResolution keeps exactly the default at dpr 1.5 and ceils above it', () => {
    expect(pickResolution(1.5)).toBe(DEFAULT_RESOLUTION);
    expect(pickResolution(1)).toBe(DEFAULT_RESOLUTION);
    expect(pickResolution(1.75)).toBe(2);
  });

  it('wideViewWidth floors to an even width instead of rounding up', () => {
    // 720 * 1801 / 720 = 1801 -> half 900.5: floor gives 1800, round would give 1802.
    expect(wideViewWidth(1801, 720, 4000)).toBe(1800);
  });

  it('phoneBoost is 1 when the core display width is 0', () => {
    const scene = { scale: { width: 1280, height: 720, displaySize: { width: 0 } } } as unknown as Phaser.Scene;
    expect(phoneBoost(scene)).toBe(1);
  });
});
