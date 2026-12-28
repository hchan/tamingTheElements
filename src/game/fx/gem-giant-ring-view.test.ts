import { describe, expect, it } from 'vitest';
import { EntityFlag, GEMS_LENGTH, GEM_T, GEM_TEAM_BASE, GemT } from '@core/index';
import { GEM_COLORS } from './gem-shapes';
import { giantRingSpots, type GiantRingFighter } from './gem-giant-ring-view';

const FIRE_STAGE = 1;
const fighter = (team: number, flags = 0): GiantRingFighter => ({ team, element: 'fire', flags, x: 100, y: 200, w: 40, h: 60 });
const block = (team: number, active: number, until: number): Int32Array => {
  const a = new Int32Array(GEMS_LENGTH);
  a[GEM_TEAM_BASE + team * GEM_T + GemT.active] = active;
  a[GEM_TEAM_BASE + team * GEM_T + GemT.until] = until;
  return a;
};

describe('giantRingSpots', () => {
  it('rings only the fighter whose team has Giant (fire kind 2, active 3), centred, in the gem colour', () => {
    const s = giantRingSpots(block(0, 3, 500), FIRE_STAGE, 100, [fighter(0), fighter(1)], false);
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ x: 120, y: 230, color: GEM_COLORS.fire });
  });
  it('draws nothing for another power-up, an ended buff, benched or dead fighters, or no block', () => {
    expect(giantRingSpots(block(0, 1, 500), FIRE_STAGE, 100, [fighter(0)], false)).toEqual([]);
    expect(giantRingSpots(block(0, 3, 100), FIRE_STAGE, 100, [fighter(0)], false)).toEqual([]);
    expect(giantRingSpots(block(0, 3, 500), FIRE_STAGE, 100, [fighter(0, EntityFlag.benched), fighter(0, EntityFlag.dead)], false)).toEqual([]);
    expect(giantRingSpots(undefined, FIRE_STAGE, 100, [fighter(0)], false)).toEqual([]);
  });
  it('leaves out a partner of another element, whom the power-up does nothing for', () => {
    expect(giantRingSpots(block(0, 3, 500), FIRE_STAGE, 100, [{ ...fighter(0), element: 'earth' }], false)).toEqual([]);
  });
  it('is steady under reduced motion and pulses otherwise', () => {
    const at = (t: number, r: boolean): { radius: number; alpha: number } | undefined => giantRingSpots(block(0, 3, 900), FIRE_STAGE, t, [fighter(0)], r)[0];
    expect(at(100, true)).toEqual(at(113, true));
    expect(at(100, false)).not.toEqual(at(125, false));
  });
});
