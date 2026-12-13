import { describe, expect, it } from 'vitest';
import {
  GEM_BUFF_TICKS as CORE_GEM_BUFF_TICKS,
  GEM_GIANT_HURTBOX_CAP_PM,
  GEM_GIANT_SCALE_PM,
  GEMS_ON as CORE_GEMS_ON,
  GEMS_PER_ROUND as CORE_GEMS_PER_ROUND,
} from '../../src/core/data/gems';
import { GEM_BUFF_TICKS, GEMS_ON, GEMS_PER_ROUND, GIANT_HURTBOX_CAP_PM, GIANT_SCALE_PM } from '../../src/game/app/gem-powerups';

// The game layer mirrors the sim's gem constants (it may import core only via the index, which does not export them);
// this repo test pins the mirror to the real values.
describe('gem power-up constants', () => {
  it('matches the sim constants in src/core/data/gems', () => {
    expect(GIANT_SCALE_PM).toBe(GEM_GIANT_SCALE_PM);
    expect(GIANT_HURTBOX_CAP_PM).toBe(GEM_GIANT_HURTBOX_CAP_PM);
    expect(GEM_BUFF_TICKS).toBe(CORE_GEM_BUFF_TICKS);
    expect(GEMS_PER_ROUND).toBe(CORE_GEMS_PER_ROUND);
    expect(GEMS_ON).toBe(CORE_GEMS_ON);
  });
});
