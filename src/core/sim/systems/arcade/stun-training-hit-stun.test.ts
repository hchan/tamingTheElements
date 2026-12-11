import { describe, expect, it } from 'vitest';
import { STUN_IMMUNE_TICKS } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { Cmd } from '../../commands';
import { createMatch } from '../../match';
import { ArcadeE } from '../../state';
import type { SimWorld } from '../../world';
import { skipIntro } from './round-testkit';
import { forcedHitStun, isStunned } from './stun';
import { E, EAST, GAME_TICK, firstHit } from './stun-testkit';

const LATE = 500;

function duelWith(training: boolean): SimWorld {
  const world = skipIntro(createMatch({
    simVersion: 5, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, xTrainingHitStun: training }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('fiara'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  }));
  const s = world.state;
  s.x[0] = 500; s.y[0] = 300; s.x[1] = 580; s.y[1] = 300; s.dir[0] = EAST; s.hp[1] = 10_000;
  s.arcade[GAME_TICK] = LATE;
  return world;
}

/** Whether a fireball hit stuns a victim whose last stun ended 2 ticks before the hit (inside the immune window). */
function stunnedInsideWindow(training: boolean): boolean {
  const at = firstHit(duelWith(training), Cmd.secondary)[0];
  const world = duelWith(training);
  world.state.arcade[E(1, ArcadeE.stunUntil)] = at - 2;
  firstHit(world, Cmd.secondary);
  return isStunned(world.state, 1);
}

describe('xTrainingHitStun (training dummy forced hit-stun)', () => {
  it('off: a hit inside the stun-immune window deals damage but starts no stun (unchanged)', () => {
    expect(STUN_IMMUNE_TICKS).toBeGreaterThan(2);
    expect(stunnedInsideWindow(false)).toBe(false);
    expect(forcedHitStun(duelWith(false).state, 1)).toBe(false);
  });

  it('on: the same hit stuns the dummy (team 1), and only team 1', () => {
    expect(stunnedInsideWindow(true)).toBe(true);
    const s = duelWith(true).state;
    expect([forcedHitStun(s, 0), forcedHitStun(s, 1)]).toEqual([false, true]);
  });
});
