import { describe, expect, it } from 'vitest';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { falloffPm, fireBlastFadePm, PROJECTILE_FALLOFF, PROJECTILE_FALLOFF_ENABLED } from '../arcade-numbers';
import { allocEntity } from '../alloc';
import { createMatch } from '../match';
import { EntityFlag, EntityKind } from '../state';
import { skipIntro } from './arcade/round-testkit';
import { ABILITY_DEFS, tableFalloffStep } from './projectile';

const SLUG = 'icicles';
const spec = PROJECTILE_FALLOFF[SLUG] ?? { fullTicks: 0, decayPm: 0, floorPm: 1000 };

function shot(arcade: boolean): { world: ReturnType<typeof createMatch>; id: number } {
  const world = createMatch({
    simVersion: 71, seed: 5, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: arcade }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('sindarosa'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  });
  if (arcade) skipIntro(world);
  const s = world.state;
  const id = allocEntity(s);
  s.kind[id] = EntityKind.projectile;
  s.flags[id] = EntityFlag.alive;
  s.defId[id] = ABILITY_DEFS.findIndex((d) => d.id === SLUG);
  s.spawnTick[id] = 0;
  s.hp[id] = 40;
  return { world, id };
}

describe('projectile falloff table (dark flag)', () => {
  it('ships off and the example slug exists', () => {
    expect(PROJECTILE_FALLOFF_ENABLED).toBe(false);
    expect(ABILITY_DEFS.some((d) => d.id === SLUG)).toBe(true);
  });

  it('flag off leaves hp unchanged every tick', () => {
    const { world, id } = shot(true);
    for (let tick = 1; tick <= 200; tick++) {
      tableFalloffStep(world, id, tick, false);
      expect(world.state.hp[id]).toBe(40);
    }
  });

  it('flag on in Classic leaves hp unchanged', () => {
    const { world, id } = shot(false);
    for (let tick = 1; tick <= 200; tick++) tableFalloffStep(world, id, tick, true);
    expect(world.state.hp[id]).toBe(40);
  });

  it('flag on decays to the floor', () => {
    const { world, id } = shot(true);
    for (let tick = 1; tick <= spec.fullTicks; tick++) tableFalloffStep(world, id, tick, true);
    expect(world.state.hp[id]).toBe(40);
    for (let tick = spec.fullTicks + 1; tick <= 200; tick++) tableFalloffStep(world, id, tick, true);
    expect(world.state.hp[id]).toBeCloseTo((40 * spec.floorPm) / 1000, 9);
  });

  it('fireBlastFadePm keeps its numbers', () => {
    expect([0, 20, 21, 100].map(fireBlastFadePm)).toEqual([1000, 1000, 990, 450]);
    expect(falloffPm({ fullTicks: 20, decayPm: 10, floorPm: 450 }, 50)).toBe(fireBlastFadePm(50));
  });
});
