import { describe, expect, it } from 'vitest';
import { FLASH_MIN_GAP_TICKS, FlashGate } from './flash-gate';

describe('flash-gate audit 1218ak', () => {
  it('pins the gap and blocks at gap-1, allows at gap', () => {
    expect(FLASH_MIN_GAP_TICKS).toBe(17);
    const g = new FlashGate();
    expect(g.allow(1, 100)).toBe(true);
    expect(g.allow(1, 116)).toBe(false);
    expect(g.allow(1, 100)).toBe(false);
    expect(g.allow(1, 117)).toBe(true);
  });

  it('a blocked flash does not move the window', () => {
    const g = new FlashGate();
    g.allow(1, 0);
    g.allow(1, 10);
    expect(g.allow(1, 17)).toBe(true);
  });

  it('tracks targets independently, resets on backwards tick and clears', () => {
    const g = new FlashGate();
    expect(g.allow(1, 50)).toBe(true);
    expect(g.allow(2, 51)).toBe(true);
    expect(g.allow(1, 10)).toBe(true);
    expect(g.allow(1, 11)).toBe(false);
    g.clear();
    expect(g.allow(2, 52)).toBe(true);
  });
});
