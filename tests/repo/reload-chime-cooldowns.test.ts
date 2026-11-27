import { describe, expect, it } from 'vitest';
import { ELEMENTAL_COOLDOWN_TICKS } from '../../src/core/data/arcade';
import { ELEMENTAL_READY_MS } from '../../src/game/audio/arcade-cues';

describe('reload chime cooldowns', () => {
  it('match the elemental cooldowns in the sim data (50 Hz, 20 ms a tick)', () => {
    expect(ELEMENTAL_READY_MS).toEqual(ELEMENTAL_COOLDOWN_TICKS.slice(0, 5).map((t) => t * 20));
  });
});
