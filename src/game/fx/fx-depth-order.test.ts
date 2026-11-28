import { describe, expect, it } from 'vitest';
import { fightYields } from '../hud/banner-lanes';
import { CHIP_DEPTH, FLOOR_DEPTH, LABEL_DEPTH } from './terrain-view-consts';

/** Draw order pins (QA r40, idea-b105): fighters sit at depth 0. */
const FIGHTER_DEPTH = 0;

describe('fx draw order', () => {
  it('terrain chips and their words draw under the fighters, over the floor', () => {
    expect(CHIP_DEPTH).toBeGreaterThan(FLOOR_DEPTH);
    expect(LABEL_DEPTH).toBeGreaterThan(CHIP_DEPTH);
    expect(LABEL_DEPTH).toBeLessThan(FIGHTER_DEPTH);
  });
  it('the FIGHT! banner is dropped for good when a super cut in during it, so it never overlaps the super effect', () => {
    expect(fightYields('FIGHT!', 91, 91)).toBe(true);
    expect(fightYields('FIGHT!', 91, -1)).toBe(false);
  });
});
