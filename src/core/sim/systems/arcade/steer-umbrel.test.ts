import { afterEach, describe, expect, it } from 'vitest';
import { ALL_ABILITIES } from '../../../data/abilities-all';
import { CHARACTERS } from '../../../data/characters';
import { characterId } from '../../../data/ids';
import type { AbilityDef } from '../../../data/types';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { Cmd } from '../../commands';
import { createMatch } from '../../match';
import { step } from '../../step';
import { EntityKind, MAX_ENTITIES } from '../../state';
import { skipIntro } from './round-testkit';

/**
 * Umbrel's spore-burst is the chosen hero opt-in for the steer step (every 8 ticks, 2 turns). It is PARKED: the opt-in
 * moved Umbrel -7.5pp in the Arcade 1v1 tournament (55.6% -> 48.1%, beyond the 5pp tolerance) and pushed Morblass to 62.8%
 * (outside 40-60%), so shipped data keeps it off (ideas/done/steer-bolt-hero-opt-in-slice.md). Turn it on by adding
 * `steerEveryTicks: 8, steerMaxTurns: 2` to the def in abilities-c.ts (SIM_VERSION bump, goldens, balance:record).
 */
const idx = ALL_ABILITIES.findIndex((d) => d.id === 'spore-burst');
const original = ALL_ABILITIES[idx] as AbilityDef;
const patchable = ALL_ABILITIES as unknown as AbilityDef[];
afterEach(() => {
  patchable[idx] = original;
});

function fire(optIn: boolean): { world: ReturnType<typeof createMatch>; id: number } {
  patchable[idx] = optIn ? ({ ...original, steerEveryTicks: 8, steerMaxTurns: 2 } as AbilityDef) : original;
  const world = createMatch({
    simVersion: 123, seed: 5, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('umbrel'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  });
  skipIntro(world);
  const s = world.state;
  s.x[0] = 100; s.y[0] = 400; s.x[1] = 5000; s.y[1] = 400;
  step(world, [Cmd.primary, 0]);
  for (let i = 0; i < MAX_ENTITIES; i++) if (s.kind[i] === EntityKind.projectile) return { world, id: i };
  throw new Error('no bolt');
}

describe('Umbrel spore-burst steering opt-in', () => {
  it('spore-burst is the first ability of umbrel and ships parked (no steer fields)', () => {
    expect(CHARACTERS.find((c) => c.id === 'umbrel')?.abilities[0]).toBe('spore-burst');
    expect('steerEveryTicks' in original || 'steerMaxTurns' in original).toBe(false);
  });

  it('opted in: turns towards a held direction, at most 2 steps; flies straight with none held', () => {
    const steered = fire(true);
    const straight = fire(true);
    const spawn = steered.world.state.dir[steered.id] ?? 0;
    for (let t = 0; t < 40; t++) {
      step(steered.world, [Cmd.up, 0]);
      step(straight.world, [0, 0]);
    }
    expect(straight.world.state.dir[straight.id]).toBe(spawn);
    expect([2, 6]).toContain(((steered.world.state.dir[steered.id] ?? 0) - spawn + 8) % 8);
    expect(steered.world.state.y[steered.id]).not.toBe(straight.world.state.y[straight.id]);
  });

  it('parked (shipped data): a held direction does not bend the bolt', () => {
    const a = fire(false);
    const b = fire(false);
    for (let t = 0; t < 40; t++) {
      step(a.world, [Cmd.up, 0]);
      step(b.world, [0, 0]);
    }
    expect(a.world.state.dir[a.id]).toBe(b.world.state.dir[b.id]);
    expect(a.world.state.y[a.id]).toBe(b.world.state.y[b.id]);
  });
});
