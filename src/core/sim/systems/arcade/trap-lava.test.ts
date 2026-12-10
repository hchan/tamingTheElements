import { describe, expect, it } from 'vitest';
import {
  LAVA_COOLDOWN_TICKS, LAVA_CRACK_ENABLED, LAVA_LIFE_TICKS, LAVA_POOL_TICKS, TRAP_ARM_TICKS, TRAP_COOLDOWN_TICKS, TRAP_FIRE_DAMAGE, TRAP_LIFE_TICKS, TrapKind,
} from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { EventSink, SimEventKind } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ARCADE_E, ArcadeE, ArcadeT, ArcadeW, TRAP_STRIDE, TRAP_TABLE, TrapF } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { Press } from './buffer';
import { skipIntro } from './round-testkit';
import { cleansableOt } from './over-time';
import { castTrap, stepTraps } from './trap';

const T = (slot: number, f: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE + f;
const GAME_TICK = ARCADE_WORLD_BASE + ArcadeW.gameTick;
const hpOf = (hp: ArrayLike<number>): number => hp[1] ?? 0;

function duel(hero: string): SimWorld {
  const setup: MatchSetup = {
    simVersion: 149, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withOverTime: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(hero), xp: 1 }],
    p2: [{ character: characterId('fiara'), xp: 1 }],
  };
  const world = skipIntro(createMatch(setup));
  const s = world.state;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 0;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  s.x[0] = 300; s.y[0] = 300; s.dir[0] = 0;
  s.x[1] = 900; s.y[1] = 360; s.dir[1] = 4;
  s.hp[1] = 10_000;
  return world;
}

/** Plants team 0's trap with the Lava Crack flag passed in, after faking a fresh trap press; returns the events. */
function plant(world: SimWorld, lava: boolean): readonly { kind: number; trap?: number }[] {
  const s = world.state;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressTick + Press.trap] = now(s) + 1;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] = (s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] ?? 0) & ~(1 << Press.trap);
  const sink = new EventSink(s.world[0] ?? 0);
  castTrap(world, sink, 0, false, false, false, lava);
  return sink.events;
}

/** Plants, arms, puts the foe on the trap and fires the pass once; returns the world just after the eruption. */
function erupt(hero: string, lava: boolean): SimWorld {
  const w = duel(hero);
  plant(w, lava);
  const s = w.state;
  for (let i = 0; i < TRAP_ARM_TICKS; i++) step(w, [0, 0]);
  s.x[1] = s.arcade[T(0, TrapF.x)] ?? 0; s.y[1] = s.arcade[T(0, TrapF.y)] ?? 0;
  s.hp[1] = 10_000;
  stepTraps(w, new EventSink(now(s)), false, false, false, lava);
  return w;
}

describe('Lava Crack (Lavax slot 3, dark flag)', () => {
  it('ships dark', () => {
    expect(LAVA_CRACK_ENABLED).toBe(false);
  });

  it('flag on: Lavax plants a Fire Bomb, life 120 after arming, cooldown 600', () => {
    const w = duel('lavax');
    const g = now(w.state);
    const ev = plant(w, true);
    expect(ev[0]).toMatchObject({ kind: SimEventKind.trapPlaced, trap: TrapKind.fireBomb });
    expect(w.state.arcade[T(0, TrapF.endAt)]).toBe(g + TRAP_ARM_TICKS + LAVA_LIFE_TICKS);
    expect(w.state.arcade[0 * ARCADE_E + ArcadeE.trapReadyAt]).toBe(g + LAVA_COOLDOWN_TICKS);
  });

  it('flag on: eruption deals damage and burns, then a pool drips 1 hp per 10 ticks for 100 ticks', () => {
    const w = erupt('lavax', true);
    const s = w.state;
    expect(10_000 - (s.hp[1] ?? 0)).toBeGreaterThanOrEqual(TRAP_FIRE_DAMAGE);
    expect(cleansableOt(s, 1)).toBeGreaterThan(0);
    expect(s.arcade[T(0, TrapF.kind)]).toBe(TrapKind.fireBomb);
    expect(s.arcade[T(0, TrapF.armAt)]).toBe(-1);
    expect(s.arcade[T(0, TrapF.endAt)]).toBe(now(s) + LAVA_POOL_TICKS);
    // Only the pool pass runs from here (clock advanced by hand), the foe stands in it.
    const fx = s.arcade[T(0, TrapF.x)] ?? 0;
    const fy = s.arcade[T(0, TrapF.y)] ?? 0;
    s.hp[1] = 10_000;
    const dripTicks: number[] = [];
    const start = now(s);
    for (let i = 0; i < LAVA_POOL_TICKS + 5 && (s.arcade[T(0, TrapF.kind)] ?? 0) !== 0; i++) {
      s.arcade[GAME_TICK] = (s.arcade[GAME_TICK] ?? 0) + 1;
      s.x[1] = fx; s.y[1] = fy;
      const before = hpOf(s.hp);
      stepTraps(w, new EventSink(now(s)), false, false, false, true);
      if (hpOf(s.hp) !== before) {
        expect(before - hpOf(s.hp)).toBe(1);
        dripTicks.push(now(s) - start);
      }
    }
    expect(dripTicks).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
    expect(s.arcade[T(0, TrapF.kind)]).toBe(0);
  });

  it('flag on: a guarding foe takes no pool drip', () => {
    const w = erupt('lavax', true);
    const s = w.state;
    s.arcade[1 * ARCADE_E + ArcadeE.blockUntil] = now(s) + 1000;
    s.hp[1] = 10_000;
    for (let i = 0; i < LAVA_POOL_TICKS; i++) {
      s.arcade[GAME_TICK] = (s.arcade[GAME_TICK] ?? 0) + 1;
      s.x[1] = s.arcade[T(0, TrapF.x)] ?? s.x[1] ?? 0;
      stepTraps(w, new EventSink(now(s)), false, false, false, true);
    }
    expect(s.hp[1]).toBe(10_000);
  });

  it('flag off: Lavax keeps the plain Fire Bomb and leaves no pool', () => {
    const w = duel('lavax');
    const g = now(w.state);
    plant(w, false);
    expect(w.state.arcade[T(0, TrapF.endAt)]).toBe(g + TRAP_ARM_TICKS + (TRAP_LIFE_TICKS[TrapKind.fireBomb] ?? 0));
    expect(w.state.arcade[0 * ARCADE_E + ArcadeE.trapReadyAt]).toBe(g + TRAP_COOLDOWN_TICKS);
    expect(erupt('lavax', false).state.arcade[T(0, TrapF.kind)]).toBe(0);
  });

  it('another fire hero keeps the plain trap and leaves no pool with the flag on', () => {
    const w = duel('fiara');
    plant(w, true);
    expect(w.state.arcade[0 * ARCADE_E + ArcadeE.trapReadyAt]).toBe(now(w.state) + TRAP_COOLDOWN_TICKS);
    expect(erupt('fiara', true).state.arcade[T(0, TrapF.kind)]).toBe(0);
  });
});
