// The sky states that change the fight (rain shortens burning, wind pushes shots) are named by the SKY badge on exactly the
// ticks the sim acts on them (versus-options-and-weather-true-1228).
import { describe, expect, it } from 'vitest';
import { createMatch, createRenderView, step } from '@core/index';
import { arcadeSetup } from '../app/arcade-setup';
import { DEFAULT_PICK } from '../app/arcade-pick';
import { seedForStage } from '../app/tour-match';
import { ambientFromSim } from '../fx/ambient-weather';
import { ambientBadge } from './ambient-badge';

/** The sim's `AmbientKind` ints with an effect row (src/core/data/ambient-effects.ts). */
const EFFECT_KINDS: Readonly<Record<number, string>> = { 3: 'rain', 8: 'wind' };

describe('the SKY badge and the sky effects', () => {
  it.each([['water', 'rain'], ['air', 'wind']] as const)('on the %s stage SKY %s is up exactly while the sim acts on it', (stage, effect) => {
    let acted = 0;
    let changes = 0;
    for (let base = 1; base <= 3; base++) {
      const world = createMatch(arcadeSetup({ ...DEFAULT_PICK, stage }, seedForStage(base * 5000, stage)));
      const view = createRenderView(world);
      let was = false;
      for (let t = 0; t < 6000; t++) {
        step(world, [0, 0]);
        const sim = view.ambientWeather();
        if (!sim) throw new Error('no ambient weather in a Versus fight');
        const acts = EFFECT_KINDS[sim.kind] === effect;
        const named = ambientBadge(ambientFromSim(sim), false, false)?.state === effect;
        expect(named, `seed ${String(base)} tick ${String(t)} blend ${String(sim.blend)}`).toBe(acts);
        if (acts) acted++;
        if (acts !== was) changes++;
        was = acts;
      }
    }
    expect(acted).toBeGreaterThan(500);
    expect(changes).toBeGreaterThanOrEqual(2);
  });
});
