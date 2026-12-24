import { describe, expect, it } from 'vitest';
import { HAZARD_ACTIVE_TICKS, ROUND_INTRO_TICKS, hazardWarnTicks } from '../../../data/arcade';
import { Cmd } from '../../commands';
import { createRenderView } from '../../view';
import { step } from '../../step';
import { createMatch } from '../../match';
import { setup } from './terrain-testkit';
import { chargedWeather } from './round-testkit';
import { stageOf } from './terrain';

/**
 * The logic of tests/e2e/stage-hazards-rest.spec.ts (water, earth and air stages): the hero of the element casts its weather in a
 * real Arcade fight, the stage swaps to that element, and the next hazard warns with that stage's kind, then strikes with no chip label.
 */
const CASES: readonly (readonly [string, number])[] = [['curomo', 2], ['rokcore', 3], ['echo', 4]];

describe('weather swap, then the new stage hazard (stage-hazards-rest)', () => {
  it.each(CASES)('%s casts its weather: the stage swaps and its hazard warns (kind = stage), then strikes', (hero, stage) => {
    const world = createMatch(setup([hero], ['pax']));
    const view = createRenderView(world);
    for (let t = 0; t < ROUND_INTRO_TICKS; t++) step(world, [0, 0]);
    chargedWeather(world);
    step(world, [Cmd.weather, 0]);
    for (let t = 0; t < 60; t++) step(world, [0, 0]);
    expect(stageOf(world.state)).toBe(stage);
    let warn = -1;
    for (let t = 0; t < 1200 && warn < 0; t++) {
      step(world, [0, 0]);
      const h = view.arcade()?.hazard ?? [];
      if (h[0] === stage && (h[6] ?? 0) > 0) warn = t;
    }
    expect(warn).toBeGreaterThanOrEqual(0);
    // Warn phase: ticks left in the warning counts down from the stage's warning length; then the strike is active.
    expect(view.arcade()?.hazard[6]).toBeLessThanOrEqual(hazardWarnTicks(stage));
    for (let t = 0; t < hazardWarnTicks(stage) + 2; t++) step(world, [0, 0]);
    const h = view.arcade()?.hazard ?? [];
    expect(h[0]).toBe(stage);
    expect(h[6]).toBe(0);
    expect(h[7]).toBeGreaterThan(0);
    expect(h[7]).toBeLessThanOrEqual(HAZARD_ACTIVE_TICKS[stage] ?? 0);
  });
});
