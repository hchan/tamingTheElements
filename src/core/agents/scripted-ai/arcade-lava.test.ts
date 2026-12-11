import { describe, expect, it } from 'vitest';
import { TrapKind } from '../../data/arcade';
import { LAVA_OWNER } from '../../data/arcade-traps';
import { ARCADE_AI_LAVA_ON, ARCADE_AI_LAVA_RANGE_PX, lavaPlantWanted } from './arcade-lava';

const bomb = { kind: TrapKind.fireBomb, x: 0, y: 0, own: true, armIn: 0, left: 50 };
const want = (dist = 60, guard = false, traps = [] as (typeof bomb)[], hero: string = LAVA_OWNER) => lavaPlantWanted(hero, dist, guard, traps, true, true);

describe('lavaPlantWanted', () => {
  it('is dark by default', () => {
    expect(ARCADE_AI_LAVA_ON).toBe(false);
    expect(lavaPlantWanted(LAVA_OWNER, 60, false, [], true)).toBe(false);
    expect(lavaPlantWanted(LAVA_OWNER, 60, false, [])).toBe(false);
  });
  it('is false with either flag off', () => {
    expect(lavaPlantWanted(LAVA_OWNER, 60, false, [], false, true)).toBe(false);
    expect(lavaPlantWanted(LAVA_OWNER, 60, false, [], true, false)).toBe(false);
  });
  it('plants for Lavax when the foe is close, not guarding, and no own bomb lives', () => {
    expect(want()).toBe(true);
    expect(want(ARCADE_AI_LAVA_RANGE_PX)).toBe(true);
  });
  it('does not plant for another hero, a far foe, a guarding foe or with an own bomb', () => {
    expect(want(60, false, [], 'fiara')).toBe(false);
    expect(want(ARCADE_AI_LAVA_RANGE_PX + 1)).toBe(false);
    expect(want(60, true)).toBe(false);
    expect(want(60, false, [bomb])).toBe(false);
    expect(want(60, false, [{ ...bomb, own: false }])).toBe(true);
  });
});
