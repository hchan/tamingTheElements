// Shared helpers for the trap-devil-*.test.ts files (split out of trap-devil-more.test.ts; not a test file).
import { DEVIL_LIFE_TICKS, DEVIL_SHOVE_TICKS, TRAP_ARM_TICKS } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { advanceGameClock, now } from '../../clock';
import { EventSink } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeT, ArcadeW, TRAP_STRIDE, TRAP_TABLE, TrapF } from '../../state';
import type { SimWorld } from '../../world';
import { Press } from './buffer';
import { skipIntro } from './round-testkit';
import { castTrap } from './trap';
import { stepDevil } from './trap-devil';

export const T = (slot: number, f: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE + f;
export const A = (w: SimWorld, f: number): number => w.state.arcade[T(0, f)] ?? 0;
export const SET = (w: SimWorld, f: number, v: number): void => { w.state.arcade[T(0, f)] = v; };
export const GT = ARCADE_WORLD_BASE + ArcadeW.gameTick;

export function duel(): SimWorld {
  const setup: MatchSetup = {
    simVersion: 149, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('cyclonius'), xp: 1 }],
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

export function planted(): SimWorld {
  const w = duel();
  const s = w.state;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressTick + Press.trap] = now(s) + 1;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] = (s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] ?? 0) & ~(1 << Press.trap);
  castTrap(w, new EventSink(now(s)), 0, false, false, false, false, false, false, false, false, true);
  return w;
}

export function armed(): SimWorld {
  const w = planted();
  for (let i = 0; i <= TRAP_ARM_TICKS; i++) { stepDevil(w, new EventSink(now(w.state)), 0); advanceGameClock(w.state); }
  return w;
}

export const go = (w: SimWorld, sink = new EventSink(now(w.state))): EventSink => { stepDevil(w, sink, 0); return sink; };

/** A shove tick for the devil (its life-relative age is a multiple of DEVIL_SHOVE_TICKS) and not a sway-flipped one. */
export function shoveTick(w: SimWorld, m: number): number {
  return A(w, TrapF.endAt) - DEVIL_LIFE_TICKS + DEVIL_SHOVE_TICKS * m;
}
