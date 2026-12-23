import { describe, expect, it } from 'vitest';
import { MINION_ROWS, type MinionRow } from '../data/arcade-minions';
import { TRAP_COOLDOWN_TICKS, TrapKind } from '../data/arcade';
import { characterId } from '../data/ids';
import { DEFAULT_SIM_FLAGS } from '../flags';
import { createObservationView } from '../agents/observation';
import { createMatch, type MatchSetup } from './match';
import { ARCADE_WORLD_BASE, TRAP_STRIDE, TRAP_TABLE, TrapF } from './state';
import { skipIntro } from './systems/arcade/round-testkit';
import { createRenderView } from './view';
import type { SimWorld } from './world';

const ROW = MINION_ROWS[1] as MinionRow;
const T = (slot: number, f: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE + f;

function duel(): SimWorld {
  const setup: MatchSetup = {
    simVersion: 149, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('fiara'), xp: 1 }],
    p2: [{ character: characterId('cyclonius'), xp: 1 }],
  };
  return skipIntro(createMatch(setup));
}

function putMinion(w: SimWorld, armAt: number): void {
  const a = w.state.arcade;
  a[T(0, TrapF.kind)] = TrapKind.minion;
  a[T(0, TrapF.x)] = 300; a[T(0, TrapF.y)] = 400; a[T(0, TrapF.team)] = 0;
  a[T(0, TrapF.armAt)] = armAt; a[T(0, TrapF.endAt)] = 100_000; a[T(0, TrapF.owner)] = 0;
}

describe('dark minion slices: view cooldown and observed hp', () => {
  it('the trap slot cooldown follows the minion row only with the map', () => {
    const w = duel();
    expect(ROW.cooldown).not.toBe(TRAP_COOLDOWN_TICKS);
    expect(createRenderView(w, undefined, { fiara: 1 }).actionBar(0)?.trap?.cooldownTicks).toBe(ROW.cooldown);
    expect(createRenderView(w).actionBar(0)?.trap?.cooldownTicks).toBe(TRAP_COOLDOWN_TICKS);
  });

  it('an armed minion is observed with its hp, other traps and an arming minion carry none', () => {
    const w = duel();
    putMinion(w, -7);
    expect(createObservationView(w, 0).arcade?.traps[0]?.minionHp).toBe(7);
    putMinion(w, 500);
    expect(createObservationView(w, 0).arcade?.traps[0]?.minionHp).toBeUndefined();
    putMinion(w, -7);
    w.state.arcade[T(0, TrapF.kind)] = TrapKind.fireBomb;
    expect(createObservationView(w, 0).arcade?.traps[0]?.minionHp).toBeUndefined();
  });
});
