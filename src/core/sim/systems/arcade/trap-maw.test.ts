import { describe, expect, it } from 'vitest';
import {
  ASH_MAW_ENABLED, MAW_COOLDOWN_TICKS, MAW_DAMAGE, MAW_LIFE_TICKS, MAW_ROOT_TICKS, TRAP_ARM_TICKS, TRAP_COOLDOWN_TICKS, TRAP_LIFE_TICKS, TrapKind,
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
import { castCleanse } from './cleanse';
import { isRooted } from './snag';
import { skipIntro } from './round-testkit';
import { cleansableOt } from './over-time';
import { castTrap, stepTraps } from './trap';

const T = (slot: number, f: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE + f;
const READY = ArcadeE.trapReadyAt;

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

/** Plants team 0's trap with the Ash Maw flag passed in, after faking a fresh trap press; returns the events. */
function plant(world: SimWorld, maw: boolean): readonly { kind: number; trap?: number }[] {
  const s = world.state;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressTick + Press.trap] = now(s) + 1;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] = (s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] ?? 0) & ~(1 << Press.trap);
  const sink = new EventSink(s.world[0] ?? 0);
  castTrap(world, sink, 0, false, false, maw);
  return sink.events;
}

function bite(hero: string, maw: boolean): SimWorld {
  const w = duel(hero);
  plant(w, maw);
  const s = w.state;
  for (let i = 0; i < TRAP_ARM_TICKS; i++) step(w, [0, 0]);
  s.x[1] = s.arcade[T(0, TrapF.x)] ?? 0; s.y[1] = s.arcade[T(0, TrapF.y)] ?? 0;
  s.hp[1] = 10_000;
  stepTraps(w, new EventSink(now(s)), false, false, maw);
  return w;
}

describe('Ashen Maw (Sindarosa slot 3, dark flag)', () => {
  it('ships dark', () => {
    expect(ASH_MAW_ENABLED).toBe(false);
  });

  it('flag on: Sindarosa plants a Spike, life 160 after arming, cooldown 550', () => {
    const w = duel('sindarosa');
    const g = now(w.state);
    const ev = plant(w, true);
    expect(ev[0]).toMatchObject({ kind: SimEventKind.trapPlaced, trap: TrapKind.spike });
    expect(w.state.arcade[T(0, TrapF.endAt)]).toBe(g + TRAP_ARM_TICKS + MAW_LIFE_TICKS);
    expect(w.state.arcade[0 * ARCADE_E + READY]).toBe(g + MAW_COOLDOWN_TICKS);
  });

  it('flag on: touch deals damage, roots 60 ticks and burns; Cleanse removes the root', () => {
    const w = bite('sindarosa', true);
    const s = w.state;
    expect(10_000 - (s.hp[1] ?? 0)).toBeGreaterThanOrEqual(MAW_DAMAGE);
    expect(isRooted(s, 1)).toBe(true);
    expect((s.arcade[1 * ARCADE_E + ArcadeE.rootUntil] ?? 0) - now(s)).toBe(MAW_ROOT_TICKS);
    expect(cleansableOt(s, 1)).toBeGreaterThan(0); // burning
    // Team 1 casts Cleanse once its own stun ends.
    s.arcade[1 * ARCADE_E + ArcadeE.stunUntil] = 0;
    s.arcade[ARCADE_TEAM_BASE + ARCADE_T + ArcadeT.pressTick + Press.cleanse] = now(s) + 1;
    s.arcade[ARCADE_TEAM_BASE + ARCADE_T + ArcadeT.pressUsed] = 0;
    castCleanse(w, new EventSink(now(s)), 1);
    expect(isRooted(s, 1)).toBe(false);
  });

  it('flag on: the bite roots without a stun, damage 18; flag off: an ordinary Spike still stuns', () => {
    const on = bite('sindarosa', true);
    expect(10_000 - (on.state.hp[1] ?? 0)).toBeGreaterThanOrEqual(MAW_DAMAGE); // 18 plus the first burn tick
    expect(isRooted(on.state, 1)).toBe(true);
    expect(on.state.arcade[1 * ARCADE_E + ArcadeE.stunUntil] ?? 0).toBeLessThanOrEqual(now(on.state));
    const off = bite('sindarosa', false);
    expect(off.state.arcade[1 * ARCADE_E + ArcadeE.stunUntil] ?? 0).toBeGreaterThan(now(off.state));
  });

  it('flag off: Sindarosa keeps the Fire Bomb and nothing roots', () => {
    const w = duel('sindarosa');
    const g = now(w.state);
    const ev = plant(w, false);
    expect(ev[0]).toMatchObject({ trap: TrapKind.fireBomb });
    expect(w.state.arcade[T(0, TrapF.endAt)]).toBe(g + TRAP_ARM_TICKS + (TRAP_LIFE_TICKS[TrapKind.fireBomb] ?? 0));
    expect(w.state.arcade[0 * ARCADE_E + READY]).toBe(g + TRAP_COOLDOWN_TICKS);
  });

  it('another fire hero keeps the plain trap with the flag on', () => {
    const w = duel('fiara');
    const ev = plant(w, true);
    expect(ev[0]).toMatchObject({ trap: TrapKind.fireBomb });
    expect(w.state.arcade[0 * ARCADE_E + READY]).toBe(now(w.state) + TRAP_COOLDOWN_TICKS);
  });
});
