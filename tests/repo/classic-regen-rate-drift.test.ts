import { describe, expect, it } from 'vitest';
import { TICK_MS } from '../../src/core/data/types';
import { REST_HEAL_FRACTION, REST_HEAL_INTERVAL } from '../../src/core/sim/systems/rest';
import { regenPerSec } from '../../src/game/hud/bars';

describe('Classic bench regen label rate', () => {
  it('regenPerSec matches the sim rest heal (REST_HEAL_FRACTION every REST_HEAL_INTERVAL ticks)', () => {
    const perSec = (maxHp: number): number =>
      Math.round(((maxHp * REST_HEAL_FRACTION * (1000 / TICK_MS)) / REST_HEAL_INTERVAL) * 10) / 10;
    for (const maxHp of [1000, 640, 1234]) expect(regenPerSec(maxHp)).toBe(perSec(maxHp));
    expect(regenPerSec(1000)).toBe(5);
  });
});
