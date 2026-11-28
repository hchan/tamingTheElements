import { describe, expect, it } from 'vitest';
import { ALL_ABILITIES } from '@core/index';
import { COMBO_GAP, obstacleCap, overlapsAny } from './combo-anchor';
import { CHIP_SIZE, chipSize } from './slim-hud';
import { abilityIdOfSprite } from './kit-names';

const above = { x: 90, y: 70, w: 20, h: 10 };

describe('obstacleCap', () => {
  it('returns the cap untouched when nothing is in the way or cap is 1', () => {
    expect(obstacleCap(100, 100, 10, 10, [], 0, 2)).toBe(2);
    expect(obstacleCap(100, 100, 10, 10, [above], 1, 1)).toBe(1);
  });
  it('ignores rects beyond count', () => {
    expect(obstacleCap(100, 100, 10, 10, [above], 0, 2)).toBe(2);
  });
  it('lowers the cap so the popped box keeps the gap from an obstacle', () => {
    const r = obstacleCap(100, 100, 10, 10, [above], 1, 2);
    expect(r).toBeGreaterThanOrEqual(1);
    expect(r).toBeLessThan(2);
    expect(overlapsAny(100, 100, 10 * r, 10 * r, [above], 1, COMBO_GAP)).toBe(false);
  });
  it('returns 1 when the unscaled box already touches', () => {
    expect(obstacleCap(100, 100, 10, 10, [{ x: 90, y: 85, w: 20, h: 10 }], 1, 2)).toBe(1);
  });
});

describe('chipSize', () => {
  it('is the bench chip side constant', () => {
    expect(chipSize()).toBe(CHIP_SIZE);
    expect(chipSize()).toBeGreaterThan(0);
  });
});

describe('abilityIdOfSprite', () => {
  it('maps a known sprite to its ability id and rejects empty or unknown', () => {
    const d = ALL_ABILITIES.find((a) => a.sprite !== '');
    if (!d) throw new Error('no ability with a sprite');
    expect(ALL_ABILITIES.some((a) => a.id === abilityIdOfSprite(d.sprite))).toBe(true);
    expect(abilityIdOfSprite('')).toBeUndefined();
    expect(abilityIdOfSprite('no-such-sprite')).toBeUndefined();
  });
});
