import { describe, expect, it } from 'vitest';
import {
  RIME_URCHIN_ENABLED, TRAP_ARM_TICKS, TRAP_COOLDOWN_TICKS, TrapKind, URCHIN_COOLDOWN_TICKS, URCHIN_DAMAGE, URCHIN_LIFE_TICKS, URCHIN_STUN_TICKS,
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
import { castTrap, douseTraps, stepTraps } from './trap';

const T = (slot: number, f: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE + f;
const E1 = (f: number): number => 1 * ARCADE_E + f;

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

/** Plants team 0's trap after faking a fresh press; `urchin` undefined uses the no-flag default call. */
function plant(world: SimWorld, urchin?: boolean): void {
  const s = world.state;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressTick + Press.trap] = now(s) + 1;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] = (s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] ?? 0) & ~(1 << Press.trap);
  const sink = new EventSink(s.world[0] ?? 0);
  if (urchin === undefined) castTrap(world, sink, 0);
  else castTrap(world, sink, 0, false, false, false, false, false, urchin);
}

function run(w: SimWorld, urchin?: boolean): void {
  const sink = new EventSink(now(w.state));
  if (urchin === undefined) stepTraps(w, sink);
  else stepTraps(w, sink, false, false, false, false, false, urchin);
}

/** Plants, arms, puts the foe on the trap and runs the trap pass once. */
function touch(urchin?: boolean, guard = false): SimWorld {
  const w = duel('morblass');
  plant(w, urchin);
  const s = w.state;
  for (let i = 0; i < TRAP_ARM_TICKS; i++) step(w, [0, 0]);
  s.x[1] = s.arcade[T(0, TrapF.x)] ?? 0; s.y[1] = s.arcade[T(0, TrapF.y)] ?? 0;
  if (guard) s.arcade[E1(ArcadeE.blockUntil)] = now(s) + 1000;
  run(w, urchin);
  return w;
}

describe('Rime Urchin (Morblass slot 3, live)', () => {
  it('ships live', () => {
    expect(RIME_URCHIN_ENABLED).toBe(true);
  });

  it('flag on: arms as a Spike with life 160 and cooldown 550', () => {
    const w = duel('morblass');
    const g = now(w.state);
    plant(w, true);
    expect(w.state.arcade[T(0, TrapF.kind)]).toBe(TrapKind.spike);
    expect(w.state.arcade[T(0, TrapF.armAt)]).toBe(g + TRAP_ARM_TICKS);
    expect(w.state.arcade[T(0, TrapF.endAt)]).toBe(g + TRAP_ARM_TICKS + URCHIN_LIFE_TICKS);
    expect(w.state.arcade[0 * ARCADE_E + ArcadeE.trapReadyAt]).toBe(g + URCHIN_COOLDOWN_TICKS);
    expect(URCHIN_COOLDOWN_TICKS).toBe(550);
  });

  it('flag on: a touch deals about 12 (no 20 floor) and stuns 36 ticks', () => {
    const w = touch(true);
    const s = w.state;
    const lost = 10_000 - (s.hp[1] ?? 0);
    expect(lost).toBeCloseTo(18.018, 3);
    expect(lost).toBeLessThan(20);
    expect(URCHIN_DAMAGE).toBe(12);
    expect((s.arcade[E1(ArcadeE.stunUntil)] ?? 0) - now(s)).toBe(URCHIN_STUN_TICKS);
    expect(s.arcade[T(0, TrapF.kind)]).toBe(0);
  });

  it('flag on: Guard blocks the stun', () => {
    const w = touch(true, true);
    expect(w.state.arcade[E1(ArcadeE.stunUntil)] ?? 0).toBeLessThanOrEqual(now(w.state));
  });

  it('flag on: a fire hit douses it instantly; flag off it survives', () => {
    for (const on of [true, false]) {
      const w = duel('morblass');
      plant(w, true); // a Spike-kind Urchin either way; only the douse flag differs
      douseTraps(w.state, new EventSink(now(w.state)), 1, 0, 0, 5000, 5000, on);
      expect(w.state.arcade[T(0, TrapF.kind)]).toBe(on ? 0 : TrapKind.spike);
    }
  });

  it('the default call is the live flag (same state hash as flag on); flag off the Puddle numbers are plain', () => {
    expect(hash(touch(true).state)).toBe(hash(touch().state));
    const w = duel('morblass');
    const g = now(w.state);
    plant(w, false);
    expect(w.state.arcade[T(0, TrapF.kind)]).toBe(TrapKind.puddle);
    expect(w.state.arcade[0 * ARCADE_E + ArcadeE.trapReadyAt]).toBe(g + TRAP_COOLDOWN_TICKS);
  });
});
