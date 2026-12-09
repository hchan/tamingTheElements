import { describe, expect, it } from 'vitest';
import { RESULT_TICKS } from '../../src/game/hud/round-result';
import { ROUND_END_TICKS } from '../../src/core/data/arcade';

// The round card keeps a hand copy of the sim's round-end hold (game code may not import core internals); this fails if they drift.
describe('round result card length: HUD copy vs sim', () => {
  it('RESULT_TICKS equals ROUND_END_TICKS', () => {
    expect(RESULT_TICKS).toBe(ROUND_END_TICKS);
  });
});
