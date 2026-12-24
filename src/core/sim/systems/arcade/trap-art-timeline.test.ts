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

// Pins what the trap-art e2e spec asserted through the page (e2e-trophy-move-hazards-trap-art-1223): the hero of each element lays its own
// kind, the trap is arming 14 ticks after the cast and armed 30 ticks later, and a trap laid at a side wall is clamped against it.
// The foe stands on the wall side so the auto-face aims the trap at the wall. Expected numbers are literals (1920 arena width, 56 px box), not read from the code under test.

function duel(hero: string, meX: number, face: number, foeX = 1700): SimWorld {
  const setup: MatchSetup = {
    simVersion: 160, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(hero), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  };
  const world = skipIntro(createMatch(setup));
  const s = world.state;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 0;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  s.x[0] = meX; s.y[0] = 380; s.dir[0] = face;
  s.x[1] = foeX; s.y[1] = foeX === 1700 ? 240 : 380; s.dir[1] = 4;
  return world;
}

const of = (evs: readonly SimEvent[], kind: number): SimEvent[] => evs.filter((e) => e.kind === kind);

function run(world: SimWorld, n: number, cmd = 0): SimEvent[] {
  let out: SimEvent[] = [];
  for (let i = 0; i < n; i++) out = out.concat(step(world, [cmd, 0]));
  return out;
}

describe('trap art timeline (was the trap-art e2e spec)', () => {
  it('pins the timing constants the e2e relied on', () => {
    expect([TRAP_CAST_TICKS, TRAP_ARM_TICKS]).toEqual([14, 30]);
  });

  it.each([['sindarosa', 3], ['curomo', 2], ['cyclonius', 4]] as const)('%s lays kind %i, arming 14 ticks after the cast, armed 30 ticks on', (hero, kind) => {
    const world = duel(hero, 700, 0);
    const placed = of(run(world, 1, Cmd.trap), SimEventKind.trapPlaced);
    expect(placed).toHaveLength(1);
    expect(placed[0]).toMatchObject({ trap: kind, slot: 0 });
    const early = run(world, 14);
    expect(of(early, SimEventKind.trapArmed)).toHaveLength(0);
    const late = run(world, 30);
    expect(of(late, SimEventKind.trapArmed)).toHaveLength(1);
    expect(of(late, SimEventKind.trapArmed)[0]).toMatchObject({ trap: kind });
  });

  it('a trap laid against the left wall sits at x 0, against the right wall at 1920 - 56', () => {
    const left = duel('sindarosa', 40, 4, 0);
    expect(of(run(left, 1, Cmd.trap), SimEventKind.trapPlaced)[0]).toMatchObject({ x: 0, trap: TrapKind.spike });
    const right = duel('sindarosa', 1800, 0, 1860);
    expect(of(run(right, 1, Cmd.trap), SimEventKind.trapPlaced)[0]).toMatchObject({ x: 1864, trap: TrapKind.spike });
  });
});
