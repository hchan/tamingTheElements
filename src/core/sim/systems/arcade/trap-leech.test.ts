import { describe, expect, it } from 'vitest';
import {
  BRINE_LEECH_ENABLED, LEECH_TITHE_HP, LEECH_SLOW_PM, TRAP_PUDDLE_SLOW_PM, LEECH_COOLDOWN_TICKS, LEECH_LIFE_TICKS, LEECH_MAX_HP, TRAP_ARM_TICKS, TRAP_COOLDOWN_TICKS, TRAP_LIFE_TICKS, TrapKind,
} from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { EventSink } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, ArcadeW, TRAP_STRIDE, TRAP_TABLE, TrapF } from '../../state';
import type { SimWorld } from '../../world';
import { Press } from './buffer';
import { skipIntro } from './round-testkit';
import { trapSlowPm } from './stun';
import { castTrap, stepTraps, trapCount } from './trap';

const T = (slot: number, f: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE + f;
const GAME_TICK = ARCADE_WORLD_BASE + ArcadeW.gameTick;

function duel(hero: string): SimWorld {
  const setup: MatchSetup = {
    simVersion: 149, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(hero), xp: 1 }],
    p2: [{ character: characterId('fiara'), xp: 1 }],
  };
  const world = skipIntro(createMatch(setup));
  const s = world.state;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 0;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  s.x[0] = 300; s.y[0] = 300; s.dir[0] = 0;
  s.x[1] = 700; s.y[1] = 300; s.dir[1] = 4;
  s.hp[1] = 10_000;
  return world;
}

function plant(world: SimWorld, leech: boolean): void {
  const s = world.state;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressTick + Press.trap] = now(s) + 1;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] = (s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] ?? 0) & ~(1 << Press.trap);
  castTrap(world, new EventSink(s.world[0] ?? 0), 0, false, leech);
}

/** One leech-flag trap pass, then the game clock moves on one tick (a full `step` would also run the flag-off pass). */
function tick(w: SimWorld, n = 1): void {
  for (let i = 0; i < n; i++) {
    stepTraps(w, new EventSink(now(w.state)), false, true);
    w.state.arcade[GAME_TICK] = (w.state.arcade[GAME_TICK] ?? 0) + 1;
  }
}

describe('Brine Leech (Curomo slot 3, dark flag)', () => {
  it('ships live (SIM_VERSION 165)', () => {
    expect(BRINE_LEECH_ENABLED).toBe(true);
  });

  it('flag on: Curomo plants a Puddle with the leech life and cooldown', () => {
    const w = duel('curomo');
    const g = now(w.state);
    plant(w, true);
    expect(w.state.arcade[T(0, TrapF.kind)]).toBe(TrapKind.puddle);
    expect(w.state.arcade[T(0, TrapF.endAt)]).toBe(g + TRAP_ARM_TICKS + LEECH_LIFE_TICKS);
    expect(w.state.arcade[0 * ARCADE_E + ArcadeE.trapReadyAt]).toBe(g + LEECH_COOLDOWN_TICKS);
    expect(trapCount(w.state, 0)).toBe(1);
  });

  it('flag off, and other water heroes, plant the plain Puddle', () => {
    for (const [hero, on] of [['curomo', false], ['ishimi', true]] as const) {
      const w = duel(hero);
      const g = now(w.state);
      plant(w, on);
      expect(w.state.arcade[T(0, TrapF.endAt)]).toBe(g + TRAP_ARM_TICKS + (TRAP_LIFE_TICKS[TrapKind.puddle] ?? 0));
      expect(w.state.arcade[0 * ARCADE_E + ArcadeE.trapReadyAt]).toBe(g + TRAP_COOLDOWN_TICKS);
    }
  });

  it('moves toward the foe, latches, drips and ends at 12 drips', () => {
    const w = duel('curomo');
    const s = w.state;
    plant(w, true);
    tick(w, TRAP_ARM_TICKS); // arming: no movement yet
    const x0 = s.arcade[T(0, TrapF.x)] ?? 0;
    tick(w, 5);
    const x1 = s.arcade[T(0, TrapF.x)] ?? 0;
    expect(x1).toBeGreaterThan(x0); // foe is to the east
    expect(x1 - x0).toBeLessThanOrEqual(5 * Math.max(1, Math.trunc(((s.speed[0] ?? 0) * 700) / 1000)));
    const hp0 = s.hp[1] ?? 0;
    for (let i = 0; i < 200 && (s.arcade[T(0, TrapF.armAt)] ?? 0) >= 0; i++) tick(w);
    expect(s.arcade[T(0, TrapF.armAt)]).toBe(-1); // latched
    expect(s.arcade[1 * ARCADE_E + ArcadeE.trapSlowUntil]).toBeGreaterThan(now(s));
    for (let i = 0; i < 200 && trapCount(s, 0) > 0; i++) tick(w);
    expect(trapCount(s, 0)).toBe(0);
    expect(hp0 - (s.hp[1] ?? 0)).toBe(LEECH_MAX_HP);
  });

  it('crawls at the walk speed of an owner whose slows sum to nothing', () => {
    const w = duel('curomo');
    const s = w.state;
    s.speed[0] = 0;
    plant(w, true);
    tick(w, TRAP_ARM_TICKS);
    const x0 = s.arcade[T(0, TrapF.x)] ?? 0;
    tick(w, 5);
    expect((s.arcade[T(0, TrapF.x)] ?? 0) - x0).toBe(5); // the slowest walk there is, 1 px a tick: it still moves, and no faster than its owner
  });

  it('dies when the host lands a hit, and when Cleanse clears the slow', () => {
    for (const how of ['hit', 'cleanse'] as const) {
      const w = duel('curomo');
      const s = w.state;
      plant(w, true);
      tick(w, TRAP_ARM_TICKS);
      for (let i = 0; i < 200 && (s.arcade[T(0, TrapF.armAt)] ?? 0) >= 0; i++) tick(w);
      tick(w, 3);
      expect(trapCount(s, 0)).toBe(1);
      if (how === 'hit') s.arcade[ARCADE_TEAM_BASE + 1 * ARCADE_T + ArcadeT.confirmTick] = now(s) + 1;
      else s.arcade[1 * ARCADE_E + ArcadeE.trapSlowUntil] = 0;
      tick(w);
      expect(trapCount(s, 0)).toBe(0);
    }
  });

  it('tithe: the cast costs 5 hp, clamped at 1, and only with the flag on', () => {
    const w = duel('curomo');
    w.state.hp[0] = 50;
    plant(w, true);
    expect(LEECH_TITHE_HP).toBe(5);
    expect(w.state.hp[0]).toBe(45);
    const low = duel('curomo');
    low.state.hp[0] = 3;
    plant(low, true);
    expect(low.state.hp[0]).toBe(1);
    const off = duel('curomo');
    off.state.hp[0] = 50;
    plant(off, false);
    expect(off.state.hp[0]).toBe(50);
  });

  it('a dash by the host breaks the latch (doused)', () => {
    const w = duel('curomo');
    const s = w.state;
    plant(w, true);
    tick(w, TRAP_ARM_TICKS);
    for (let i = 0; i < 200 && (s.arcade[T(0, TrapF.armAt)] ?? 0) >= 0; i++) tick(w);
    tick(w, 3);
    expect(trapCount(s, 0)).toBe(1);
    s.arcade[1 * ARCADE_E + ArcadeE.dashUntil] = now(s) + 10;
    tick(w);
    expect(trapCount(s, 0)).toBe(0);
  });

  it('latched: the host walks at 700 per mille with the flag on; flag off keeps the Puddle 500', () => {
    const w = duel('curomo');
    const s = w.state;
    plant(w, true);
    tick(w, TRAP_ARM_TICKS);
    expect(trapSlowPm(s, 1, true)).toBe(1000); // not slowed yet
    for (let i = 0; i < 200 && (s.arcade[T(0, TrapF.armAt)] ?? 0) >= 0; i++) tick(w);
    tick(w, 2);
    expect(LEECH_SLOW_PM).toBe(700);
    expect(trapSlowPm(s, 1, true)).toBe(700);
    expect(trapSlowPm(s, 1, false)).toBe(TRAP_PUDDLE_SLOW_PM);
    expect(trapSlowPm(s, 0, true)).toBe(1000); // the owner is not slowed
  });
});
