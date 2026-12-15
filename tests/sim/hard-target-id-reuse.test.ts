import { describe, expect, it } from 'vitest';
import { isIdReuse, type Shot } from '../../tools/sim/hard-target-avoidance';

const shot = (x: number, y: number, vx: number, vy: number, owner?: number): Shot => ({ x, y, w: 4, h: 4, vx, vy, owner });

describe('isIdReuse', () => {
  it('flags a different known owner even when the position is continuous', () => {
    expect(isIdReuse(shot(0, 0, 5, 0, 1), shot(5, 0, 5, 0, 2))).toBe(true);
  });

  it('ignores the owner when either side does not know it', () => {
    expect(isIdReuse(shot(0, 0, 5, 0, 1), shot(5, 0, 5, 0))).toBe(false);
    expect(isIdReuse(shot(0, 0, 5, 0), shot(5, 0, 5, 0, 2))).toBe(false);
  });

  it('is false for a normal step of one speed, and for the same owner', () => {
    expect(isIdReuse(shot(0, 0, 3, 4, 1), shot(3, 4, 3, 4, 1))).toBe(false);
  });

  it('allows 10% slack but flags a jump beyond 1.21 * speed^2 + 1', () => {
    expect(isIdReuse(shot(0, 0, 10, 0), shot(11, 0, 10, 0))).toBe(false); // 121 vs 121 + 1
    expect(isIdReuse(shot(0, 0, 10, 0), shot(12, 0, 10, 0))).toBe(true); // 144 > 122.1
  });

  it('uses the larger of the two speeds', () => {
    expect(isIdReuse(shot(0, 0, 1, 0), shot(10, 0, 10, 0))).toBe(false);
    expect(isIdReuse(shot(0, 0, 10, 0), shot(10, 0, 1, 0))).toBe(false);
  });
});
