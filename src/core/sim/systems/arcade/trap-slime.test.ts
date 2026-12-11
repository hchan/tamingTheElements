import { describe, expect, it } from 'vitest';
import {
  BLOAT_SLIME_ENABLED, SLIME_COOLDOWN_TICKS, SLIME_LIFE_TICKS, SLIME_LINGER_TICKS, SLIME_SLOW_TICKS, TRAP_ARM_TICKS, TRAP_COOLDOWN_TICKS, TrapKind,
} from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { EventSink } from '../../events';
import { hash } from '../../hash';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ARCADE_E, ArcadeE, ArcadeT, ArcadeW, TRAP_STRIDE, TRAP_TABLE, TrapF } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { Press } from './buffer';
import { skipIntro } from './round-testkit';
import { castTrap, stepTraps } from './trap';

const T = (slot: number, f: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE + f;
const GAME_TICK = ARCADE_WORLD_BASE + ArcadeW.gameTick;
const SLOW = 1 * ARCADE_E + ArcadeE.trapSlowUntil;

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

/** Plants team 0's trap after faking a fresh press; `slime` undefined uses the no-flag default call. */
function plant(world: SimWorld, slime?: boolean): void {
  const s = world.state;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressTick + Press.trap] = now(s) + 1;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] = (s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] ?? 0) & ~(1 << Press.trap);
  const sink = new EventSink(s.world[0] ?? 0);
  if (slime === undefined) castTrap(world, sink, 0);
  else castTrap(world, sink, 0, false, false, false, false, slime);
}

/** Plants, arms, puts the foe on the trap and runs the trap pass once. `slime` undefined: the no-flag call. */
function burst(slime?: boolean): SimWorld {
  const w = duel('ishimi');
  plant(w, slime);
  const s = w.state;
  for (let i = 0; i < TRAP_ARM_TICKS; i++) step(w, [0, 0]);
  s.x[1] = s.arcade[T(0, TrapF.x)] ?? 0; s.y[1] = s.arcade[T(0, TrapF.y)] ?? 0;
  const sink = new EventSink(now(s));
  if (slime === undefined) stepTraps(w, sink);
  else stepTraps(w, sink, false, false, false, false, slime);
  return w;
}

describe('Bloat Slime (Ishimi slot 3, dark flag)', () => {
  it('ships dark', () => {
    expect(BLOAT_SLIME_ENABLED).toBe(false);
  });

  it('flag on: life 250 and cooldown 500', () => {
    const w = duel('ishimi');
    const g = now(w.state);
    plant(w, true);
    expect(w.state.arcade[T(0, TrapF.kind)]).toBe(TrapKind.puddle);
    expect(w.state.arcade[T(0, TrapF.endAt)]).toBe(g + TRAP_ARM_TICKS + SLIME_LIFE_TICKS);
    expect(w.state.arcade[0 * ARCADE_E + ArcadeE.trapReadyAt]).toBe(g + SLIME_COOLDOWN_TICKS);
  });

  it('flag on: a splash hit slows 120 ticks, then the floor lingers 60 ticks', () => {
    const w = burst(true);
    const s = w.state;
    const g = now(s);
    expect(s.arcade[SLOW]).toBe(g + SLIME_SLOW_TICKS);
    expect(s.arcade[T(0, TrapF.kind)]).toBe(TrapKind.puddle);
    expect(s.arcade[T(0, TrapF.armAt)]).toBe(-1);
    expect(s.arcade[T(0, TrapF.endAt)]).toBe(g + SLIME_LINGER_TICKS);
    const fx = s.arcade[T(0, TrapF.x)] ?? 0;
    const fy = s.arcade[T(0, TrapF.y)] ?? 0;
    for (let i = 0; i < SLIME_LINGER_TICKS; i++) {
      s.arcade[GAME_TICK] = (s.arcade[GAME_TICK] ?? 0) + 1;
      s.x[1] = fx; s.y[1] = fy;
      stepTraps(w, new EventSink(now(s)), false, false, false, false, true);
    }
    expect(s.arcade[T(0, TrapF.kind)]).toBe(0);
    expect(s.arcade[SLOW]).toBeGreaterThan(now(s));
  });

  it('flag off: state hash equals the no-flag run and the Puddle numbers are plain', () => {
    const off = burst(false);
    const plain = burst();
    expect(hash(off.state)).toBe(hash(plain.state));
    expect(off.state.arcade[T(0, TrapF.armAt)]).not.toBe(-1);
    const w = duel('ishimi');
    const g = now(w.state);
    plant(w, false);
    expect(w.state.arcade[0 * ARCADE_E + ArcadeE.trapReadyAt]).toBe(g + TRAP_COOLDOWN_TICKS);
  });
});
