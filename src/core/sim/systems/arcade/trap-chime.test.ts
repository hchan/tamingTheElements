import { describe, expect, it, vi } from 'vitest';
import {
  CHIME_COOLDOWN_TICKS, CHIME_DAMAGE, CHIME_LIFE_TICKS, CHIME_RING_GAP_TICKS, RESONANCE_CHIME_ENABLED, TRAP_ARM_TICKS, TrapKind,
} from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { EventSink } from '../../events';
import { hash } from '../../hash';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_E, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, ArcadeW, TRAP_STRIDE, TRAP_TABLE, TrapF } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { Press } from './buffer';
import { skipIntro } from './round-testkit';
import { castTrap, stepTraps } from './trap';

// The numbers here are about their own rule, not the hour: day phase damage (tested in luminance-*.test.ts) is off.
vi.mock('./luminance', (orig) => orig<typeof import('./luminance')>().then((m) => ({ ...m, LUMINANCE_SIM_ON: false })));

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
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 4; // air stage: a trap with no element of its own is the Gust
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  s.x[0] = 300; s.y[0] = 300; s.dir[0] = 0;
  s.x[1] = 900; s.y[1] = 360; s.dir[1] = 4;
  s.hp[1] = 10_000;
  return world;
}

/** Plants team 0's trap after faking a fresh press; `chime` undefined uses the no-flag default call. */
function plant(world: SimWorld, chime?: boolean): void {
  const s = world.state;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressTick + Press.trap] = now(s) + 1;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] = (s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] ?? 0) & ~(1 << Press.trap);
  const sink = new EventSink(s.world[0] ?? 0);
  if (chime === undefined) castTrap(world, sink, 0);
  else castTrap(world, sink, 0, false, false, false, false, false, false, chime);
}

function run(w: SimWorld, chime?: boolean): void {
  const sink = new EventSink(now(w.state));
  if (chime === undefined) stepTraps(w, sink);
  else stepTraps(w, sink, false, false, false, false, false, false, chime);
}

/** Plants, arms, puts the foe on the trap and runs ring 1. */
function ring1(chime?: boolean): SimWorld {
  const w = duel('echo');
  plant(w, chime);
  const s = w.state;
  for (let i = 0; i < TRAP_ARM_TICKS; i++) step(w, [0, 0]);
  s.x[1] = s.arcade[T(0, TrapF.x)] ?? 0; s.y[1] = s.arcade[T(0, TrapF.y)] ?? 0;
  run(w, chime);
  return w;
}

/** Advances the game clock `n` ticks (hit-stop frames do not count) with the trap slot parked (the default stepTraps runs flag off), then restores it. */
function wait(w: SimWorld, n: number): void {
  const b = ARCADE_WORLD_BASE + TRAP_TABLE;
  const saved = w.state.arcade.slice(b, b + TRAP_STRIDE);
  w.state.arcade.fill(0, b, b + TRAP_STRIDE);
  const to = now(w.state) + n;
  for (let i = 0; i < 1000 && now(w.state) < to; i++) step(w, [0, 0]);
  w.state.arcade.set(saved, b);
}

describe('Resonance Chime (Echo slot 3, live since SIM_VERSION 176)', () => {
  it('ships live at 9 damage and cooldown 800', () => {
    expect(RESONANCE_CHIME_ENABLED).toBe(true);
    expect(CHIME_COOLDOWN_TICKS).toBe(800);
  });

  it('flag on: a Gust with life 150 and cooldown 800', () => {
    const w = duel('echo');
    const g = now(w.state);
    plant(w, true);
    expect(w.state.arcade[T(0, TrapF.kind)]).toBe(TrapKind.gust);
    expect(w.state.arcade[T(0, TrapF.endAt)]).toBe(g + TRAP_ARM_TICKS + CHIME_LIFE_TICKS);
    expect(w.state.arcade[0 * ARCADE_E + ArcadeE.trapReadyAt]).toBe(g + CHIME_COOLDOWN_TICKS);
  });

  it('flag on: ring 1 hits for about 9 and the slot waits for ring 2', () => {
    const w = ring1(true);
    const lost = 10_000 - (w.state.hp[1] ?? 0);
    expect(lost).toBeCloseTo(12.1968, 3);
    expect(lost).toBeLessThan(13);
    expect(CHIME_DAMAGE).toBe(9);
    expect(w.state.arcade[T(0, TrapF.kind)]).toBe(TrapKind.gust);
    expect(w.state.arcade[T(0, TrapF.armAt)]).toBe(-1);
    expect(w.state.arcade[T(0, TrapF.endAt)]).toBe(now(w.state) + CHIME_RING_GAP_TICKS);
  });

  it('flag on: ring 2 lands 50 ticks later in the 1.5x radius, past ring 1 reach', () => {
    const w = ring1(true);
    const s = w.state;
    s.x[1] = (s.arcade[T(0, TrapF.x)] ?? 0) + 28 + 62; // outside the 104 px ring 1 square, inside the 156 px ring 2 square
    wait(w, CHIME_RING_GAP_TICKS - 1);
    const early = s.hp[1] ?? 0;
    run(w, true);
    expect(s.hp[1]).toBe(early); // still the ripple window
    expect(s.arcade[T(0, TrapF.kind)]).toBe(TrapKind.gust);
    wait(w, 1);
    s.x[1] = (s.arcade[T(0, TrapF.x)] ?? 0) + 28 + 62; // the foe stayed in the ring 2 square (knockback may have moved it)
    s.y[1] = s.arcade[T(0, TrapF.y)] ?? 0;
    run(w, true);
    expect(early - (s.hp[1] ?? 0)).toBeCloseTo(12.1968, 3);
    expect(s.arcade[T(0, TrapF.kind)]).toBe(0);
  });

  it('flag on: leaving the radius dodges ring 2', () => {
    const w = ring1(true);
    const s = w.state;
    s.x[1] = (s.arcade[T(0, TrapF.x)] ?? 0) + 400;
    wait(w, CHIME_RING_GAP_TICKS);
    const before = s.hp[1] ?? 0;
    run(w, true);
    expect(s.hp[1]).toBe(before);
    expect(s.arcade[T(0, TrapF.kind)]).toBe(0);
  });

  it('flag on: Guard blocks ring 2', () => {
    const w = ring1(true);
    const s = w.state;
    wait(w, CHIME_RING_GAP_TICKS);
    s.arcade[E1(ArcadeE.blockUntil)] = now(s) + 1000;
    s.arcade[E1(ArcadeE.stunUntil)] = 0;
    const before = s.hp[1] ?? 0;
    run(w, true);
    expect(before - (s.hp[1] ?? 0)).toBeLessThan(CHIME_DAMAGE / 2);
    expect(s.arcade[E1(ArcadeE.stunUntil)] ?? 0).toBeLessThanOrEqual(now(s));
  });

  it('default call is the live run; flag off (explicit false) differs and nothing rings', () => {
    expect(hash(ring1(true).state)).toBe(hash(ring1().state));
    expect(hash(ring1(false).state)).not.toBe(hash(ring1().state));
    expect(ring1(false).state.arcade[T(0, TrapF.armAt)]).not.toBe(-1);
  });
});
