import { describe, expect, it } from 'vitest';
import {
  COMBO_STUN_CAP_TICKS, GRAVE_TUSKS_ENABLED, TRAP_ARM_TICKS, TRAP_COOLDOWN_TICKS, TRAP_LIFE_TICKS, TRAP_SPIKE_STUN_TICKS, TrapKind, TUSK_COOLDOWN_TICKS,
  TUSK_LIFE_TICKS,
} from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { EventSink, SimEventKind } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, ArcadeW, TRAP_STRIDE, TRAP_TABLE, TrapF } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { Press } from './buffer';
import { skipIntro } from './round-testkit';
import { castTrap, stepTraps, trapCount } from './trap';

const T = (slot: number, f: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE + f;
const READY = ArcadeE.trapReadyAt;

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
  s.x[1] = 900; s.y[1] = 360; s.dir[1] = 4;
  s.hp[1] = 10_000;
  return world;
}

/** Plants team 0's trap with the dark flag passed in, after faking a fresh trap press; returns the events. */
function plant(world: SimWorld, tusks: boolean, shell?: boolean): readonly { kind: number; trap?: number }[] {
  const s = world.state;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressTick + Press.trap] = now(s) + 1;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] = (s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] ?? 0) & ~(1 << Press.trap);
  const sink = new EventSink(s.world[0] ?? 0);
  if (shell === undefined) castTrap(world, sink, 0, tusks);
  else castTrap(world, sink, 0, tusks, false, false, false, false, false, false, shell);
  return sink.events;
}

describe('Grave Tusks (Pax slot 3, live)', () => {
  it('ships live', () => {
    expect(GRAVE_TUSKS_ENABLED).toBe(true);
    expect(ARCADE_T).toBe(27);
  });

  it('flag on: Pax plants a Spike that lives 160 ticks after arming, 700 tick cooldown, cap 1', () => {
    const w = duel('pax');
    const g = now(w.state);
    const ev = plant(w, true);
    expect(ev[0]).toMatchObject({ kind: SimEventKind.trapPlaced, trap: TrapKind.spike });
    expect(w.state.arcade[T(0, TrapF.endAt)]).toBe(g + TRAP_ARM_TICKS + TUSK_LIFE_TICKS);
    expect(w.state.arcade[0 * ARCADE_E + READY]).toBe(g + TUSK_COOLDOWN_TICKS);
    expect(trapCount(w.state, 0)).toBe(1);
    // Cooldown cleared but the cap of 1 still refuses a second tusk (a plain spike would allow it: see the test below).
    w.state.arcade[0 * ARCADE_E + READY] = 0;
    w.state.x[0] = 300; w.state.y[0] = 700;
    expect(plant(w, true)).toHaveLength(0);
    expect(trapCount(w.state, 0)).toBe(1);
    expect(plant(w, false)).toHaveLength(1);
    expect(trapCount(w.state, 0)).toBe(2);
  });

  it('flag on: the tusks hit for at least 20 and stun TUSK_STUN_TICKS (plain spike: 36)', () => {
    const run = (tusks: boolean): { lost: number; stun: number } => {
      const w = duel('pax');
      plant(w, tusks);
      const s = w.state;
      for (let i = 0; i < TRAP_ARM_TICKS; i++) step(w, [0, 0]);
      s.x[1] = s.arcade[T(0, TrapF.x)] ?? 0; s.y[1] = s.arcade[T(0, TrapF.y)] ?? 0;
      const hp0 = s.hp[1] ?? 0;
      stepTraps(w, new EventSink(now(s)), tusks);
      return { lost: hp0 - (s.hp[1] ?? 0), stun: (s.arcade[1 * ARCADE_E + ArcadeE.stunUntil] ?? 0) - now(s) };
    };
    const on = run(true);
    const off = run(false);
    expect(on.lost).toBeGreaterThanOrEqual(20);
    expect(on.stun).toBeGreaterThan(off.stun);
    expect(on.stun).toBe(COMBO_STUN_CAP_TICKS); // 70 is clamped to the 60 tick combo stun cap (a stun over it would recover the victim instead)
    expect(off.stun).toBeLessThanOrEqual(TRAP_SPIKE_STUN_TICKS + 2);
  });

  it('another earth hero keeps the plain spike even with the flag on', () => {
    const r = duel('rokcore');
    const g = now(r.state);
    plant(r, true, false); // the Stone Shell flag is live now (SIM_VERSION 177), so it is forced off here
    expect(r.state.arcade[T(0, TrapF.endAt)]).toBe(g + TRAP_ARM_TICKS + (TRAP_LIFE_TICKS[TrapKind.spike] ?? 0));
    expect(r.state.arcade[0 * ARCADE_E + READY]).toBe(g + TRAP_COOLDOWN_TICKS);
  });

  it('flag off: Pax plants the plain spike', () => {
    const w = duel('pax');
    const g = now(w.state);
    plant(w, false);
    expect(w.state.arcade[T(0, TrapF.endAt)]).toBe(g + TRAP_ARM_TICKS + (TRAP_LIFE_TICKS[TrapKind.spike] ?? 0));
    expect(w.state.arcade[0 * ARCADE_E + READY]).toBe(g + TRAP_COOLDOWN_TICKS);
  });
});
