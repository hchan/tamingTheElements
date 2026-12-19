import { describe, expect, it } from 'vitest';
import { FLASH_MIN_GAP_TICKS, FlashGate } from './flash-gate';

describe('FlashGate exact values (audit 1218q)', () => {
  it('gap is 17 ticks and every-tick hits flash exactly every 17th tick', () => {
    expect(FLASH_MIN_GAP_TICKS).toBe(17);
    const g = new FlashGate();
    const at: number[] = [];
    for (let t = 0; t < 100; t++) if (g.allow(7, t)) at.push(t);
    expect(at).toEqual([0, 17, 34, 51, 68, 85]);
  });
  it('clear forgets every target; a tick equal to the last flash is blocked', () => {
    const g = new FlashGate();
    expect(g.allow(1, 10)).toBe(true);
    expect(g.allow(1, 10)).toBe(false);
    g.clear();
    expect(g.allow(1, 10)).toBe(true);
    expect(g.allow(1, 9)).toBe(true);
    expect(g.allow(1, 25)).toBe(false);
    expect(g.allow(1, 26)).toBe(true);
  });
});
