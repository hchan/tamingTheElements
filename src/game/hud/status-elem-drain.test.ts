import { describe, expect, it } from 'vitest';
import { Cmd, DEFAULT_SIM_FLAGS, ROUND_INTRO_TICKS, SIM_VERSION, characterId, createMatch, createRenderView, step } from '@core/index';
import { ELEMENTAL_TICKS } from '@core/lazy-index';
import { collectStatusChips, ELEMENTAL_BUFF_TICKS } from './status-icons';

describe('elemental buff chip on a real match', () => {
  it('its time bar drains with the buff and the chip goes when it ends', () => {
    const world = createMatch({
      simVersion: SIM_VERSION, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
      p1: [{ character: characterId('fiara'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
    });
    const view = createRenderView(world);
    for (let i = 0; i <= ROUND_INTRO_TICKS; i++) step(world, [0, 0]);
    step(world, [Cmd.elemental, 0]);
    const chip = () => collectStatusChips(view, 0, view.arcade()?.active(0) ?? -1, 'fire', 0).find((c) => c.key === 'elem');
    const start = chip()?.remaining ?? 0;
    expect(start).toBeGreaterThan(0.95);
    for (let i = 0; i < ELEMENTAL_TICKS / 2; i++) step(world, [0, 0]);
    expect(chip()?.remaining).toBeCloseTo(start - 0.5, 1);
    for (let i = 0; i < ELEMENTAL_TICKS / 2; i++) step(world, [0, 0]);
    expect(chip()).toBeUndefined();
    expect(ELEMENTAL_BUFF_TICKS).toBe(ELEMENTAL_TICKS);
  });
});
