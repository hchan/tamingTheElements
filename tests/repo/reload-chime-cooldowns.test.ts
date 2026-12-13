import { describe, expect, it } from 'vitest';
import { ELEMENTAL_COOLDOWN_TICKS } from '../../src/core/data/arcade';
import { ELEMENTAL_READY_TICKS } from '../../src/game/audio/arcade-cues';

describe('reload chime cooldowns', () => {
  it('match the elemental cooldowns in the sim data (in sim ticks)', () => {
    expect(ELEMENTAL_READY_TICKS).toEqual(ELEMENTAL_COOLDOWN_TICKS.slice(0, 5));
  });
});
