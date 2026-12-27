import { describe, expect, it } from 'vitest';
import { SUPPORT_HEAL_COOLDOWN_TICKS } from '../../src/core/data/arcade';
import { ASSIST_DAMAGE_TAKEN_PM } from '../../src/core/data/arcade-assist';
import { MAGIC_MAX, MAGIC_ORB, MAGIC_REGEN, MAGIC_START } from '../../src/core/data/arcade-magic';
import { ASSIST_EXTRA_DAMAGE_PCT, ORB_CAP, ORB_REGEN_TICKS, ORB_START, SUPPORT_HEAL_COOLDOWN } from '../../src/game/platform/cleanse-info';

/** The view copies of core numbers that help texts print (src/ui cannot import the core data files). */
describe('help text numbers match core', () => {
  it('orbs, the support wait and the assist damage', () => {
    expect([ORB_CAP, ORB_START, ORB_REGEN_TICKS]).toEqual([MAGIC_MAX / MAGIC_ORB, MAGIC_START / MAGIC_ORB, MAGIC_ORB / MAGIC_REGEN]);
    expect(SUPPORT_HEAL_COOLDOWN).toBe(SUPPORT_HEAL_COOLDOWN_TICKS);
    expect(ASSIST_EXTRA_DAMAGE_PCT).toBe((ASSIST_DAMAGE_TAKEN_PM - 1000) / 10);
  });
});
