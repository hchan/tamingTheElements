import { describe, expect, it } from 'vitest';
import { TRAP_ARM_TICKS, TRAP_CAST_TICKS, TrapKind } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { Cmd } from '../../commands';
import { SimEventKind, type SimEvent } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_WORLD_BASE, ArcadeW } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { skipIntro } from './round-testkit';

// Pins the Ember Moth case of the trap-art e2e (e2e-trophy-move-hero-look-1223): with withSummons on, Fiara's trap cast lays kind 5
// (the moth), arming 14 ticks after the cast and armed 30 ticks later; trap-art-timeline.test.ts pins the other four kinds.

function duel(withSummons: boolean): SimWorld {
  const setup: MatchSetup = {
    simVersion: 160, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withSummons }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('fiara'), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  };
  const world = skipIntro(createMatch(setup));
  const s = world.state;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 0;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  s.x[0] = 700; s.y[0] = 380; s.dir[0] = 0;
  s.x[1] = 1700; s.y[1] = 240; s.dir[1] = 4;
  return world;
}

const of = (evs: readonly SimEvent[], kind: number): SimEvent[] => evs.filter((e) => e.kind === kind);

function run(world: SimWorld, n: number, cmd = 0): SimEvent[] {
  let out: SimEvent[] = [];
  for (let i = 0; i < n; i++) out = out.concat(step(world, [cmd, 0]));
  return out;
}

describe('Ember Moth trap timeline (was the trap-art e2e moth test)', () => {
  it('withSummons: the cast lays kind 5, armed 14 + 30 ticks on', () => {
    expect(TrapKind.moth).toBe(5);
    const world = duel(true);
    const placed = of(run(world, 1, Cmd.trap), SimEventKind.trapPlaced);
    expect(placed).toHaveLength(1);
    expect(placed[0]).toMatchObject({ trap: 5, slot: 0 });
    expect(of(run(world, TRAP_CAST_TICKS), SimEventKind.trapArmed)).toHaveLength(0);
    const late = of(run(world, TRAP_ARM_TICKS), SimEventKind.trapArmed);
    expect(late).toHaveLength(1);
    expect(late[0]).toMatchObject({ trap: 5 });
  });

  it('flag off: the same cast lays a plain Fire Bomb (kind 3), not the moth', () => {
    const placed = of(run(duel(false), 1, Cmd.trap), SimEventKind.trapPlaced);
    expect(placed[0]).toMatchObject({ trap: TrapKind.fireBomb });
  });
});
