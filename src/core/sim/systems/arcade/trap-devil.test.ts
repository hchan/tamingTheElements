import { describe, expect, it } from 'vitest';
import {
  DEVIL_COOLDOWN_TICKS, DEVIL_HP, DEVIL_LIFE_TICKS, DEVIL_SHOVE_TICKS, DUST_DEVIL_ENABLED, TRAP_ARM_TICKS, TrapKind, TrapReason,
} from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { advanceGameClock, now } from '../../clock';
import { EventSink, SimEventKind } from '../../events';
import { hash } from '../../hash';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_E, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, ArcadeW, TRAP_STRIDE, TRAP_TABLE, TrapF } from '../../state';
import type { SimWorld } from '../../world';
import { Press } from './buffer';
import { skipIntro } from './round-testkit';
import { castTrap, stepTraps } from './trap';
import { devilBlocks, devilMeleeHit } from './trap-devil';

const T = (slot: number, f: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE + f;
const A = (w: SimWorld, f: number): number => w.state.arcade[T(0, f)] ?? 0;

function duel(): SimWorld {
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

function plant(w: SimWorld, devil?: boolean): void {
  const s = w.state;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressTick + Press.trap] = now(s) + 1;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] = (s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] ?? 0) & ~(1 << Press.trap);
  const sink = new EventSink(now(s));
  if (devil === undefined) castTrap(w, sink, 0);
  else castTrap(w, sink, 0, false, false, false, false, false, false, false, false, devil);
}

function run(w: SimWorld, devil: boolean, sink: EventSink = new EventSink(now(w.state))): void {
  stepTraps(w, sink, false, false, false, false, false, false, false, false, devil);
}

/** Plants and runs the trap pass until the devil is armed. */
function armed(): SimWorld {
  const w = duel();
  plant(w, true);
  for (let i = 0; i <= TRAP_ARM_TICKS; i++) { run(w, true); advanceGameClock(w.state); }
  run(w, true);
  return w;
}

/** Puts an enemy shot (team 1) with `dmg` damage on the devil. */
function shotOn(w: SimWorld, dmg: number): number {
  const s = w.state;
  const id = 2;
  s.team[id] = 1; s.owner[id] = 1; s.hp[id] = dmg; s.w[id] = 10; s.h[id] = 10;
  s.x[id] = A(w, TrapF.x) + 5; s.y[id] = A(w, TrapF.y) + 5;
  return id;
}

describe('Dust Devil (Cyclonius slot 3, live flag)', () => {
  it('ships live', () => {
    expect(DUST_DEVIL_ENABLED).toBe(true);
  });

  it('flag on: arms as a gust with life 200, cooldown 650 and hp 10', () => {
    const w = duel();
    const g = now(w.state);
    plant(w, true);
    expect(A(w, TrapF.kind)).toBe(TrapKind.gust);
    expect(A(w, TrapF.endAt)).toBe(g + TRAP_ARM_TICKS + DEVIL_LIFE_TICKS);
    expect(w.state.arcade[0 * ARCADE_E + ArcadeE.trapReadyAt]).toBe(g + DEVIL_COOLDOWN_TICKS);
    expect(A(armed(), TrapF.armAt)).toBe(-DEVIL_HP);
  });

  it('flag on: drifts toward the foe on a swaying line', () => {
    const w = armed();
    const x0 = A(w, TrapF.x);
    const y0 = A(w, TrapF.y);
    for (let i = 0; i < 20; i++) { run(w, true); advanceGameClock(w.state); }
    expect(A(w, TrapF.x)).toBeGreaterThan(x0);
    expect(A(w, TrapF.y)).not.toBe(y0);
  });

  it('flag on: shoves a touching foe every 40 ticks, no damage', () => {
    const w = armed();
    const s = w.state;
    let shoves = 0;
    for (let i = 0; i < DEVIL_SHOVE_TICKS * 2; i++) {
      s.x[1] = A(w, TrapF.x); s.y[1] = A(w, TrapF.y);
      s.arcade[ARCADE_E + ArcadeE.kbVx] = 0;
      s.arcade[ARCADE_E + ArcadeE.kbVy] = 0;
      run(w, true);
      if ((s.arcade[ARCADE_E + ArcadeE.kbVx] ?? 0) !== 0 || (s.arcade[ARCADE_E + ArcadeE.kbVy] ?? 0) !== 0) shoves++;
      advanceGameClock(w.state);
    }
    expect(shoves).toBe(2);
    expect(s.hp[1]).toBe(10_000);
  });

  it('flag on: blocks shots and dies at 10 damage', () => {
    const w = armed();
    const s = w.state;
    const sink = new EventSink(now(s));
    expect(devilBlocks(s, sink, shotOn(w, 6), true)).toBe(true);
    expect(A(w, TrapF.armAt)).toBe(-4);
    expect(devilBlocks(s, sink, shotOn(w, 4), true)).toBe(true);
    expect(A(w, TrapF.kind)).toBe(0);
    expect(sink.events.some((e) => e.kind === SimEventKind.trapTriggered && e['reason'] === TrapReason.broken)).toBe(true);
  });

  it('flag on: a melee for 10 breaks the devil, less reduces it, a Hurricane counts once', () => {
    const w = armed();
    const s = w.state;
    const sink = new EventSink(now(s));
    const melee = (id: number, dmg: number): number => {
      s.team[id] = 1; s.owner[id] = 1; s.hp[id] = dmg; s.w[id] = 20; s.h[id] = 20;
      s.x[id] = A(w, TrapF.x); s.y[id] = A(w, TrapF.y);
      return id;
    };
    const hurricane = melee(3, 4);
    devilMeleeHit(s, sink, hurricane, true);
    expect(A(w, TrapF.armAt)).toBe(-6);
    s.hp[hurricane] = 2;
    devilMeleeHit(s, sink, hurricane, true);
    advanceGameClock(s);
    devilMeleeHit(s, sink, hurricane, true);
    expect(A(w, TrapF.armAt)).toBe(-6);
    devilMeleeHit(s, sink, melee(4, 10), true);
    expect(A(w, TrapF.kind)).toBe(0);
    expect(sink.events.some((e) => e.kind === SimEventKind.trapTriggered && e['reason'] === TrapReason.broken)).toBe(true);
  });

  it('flag off: a melee leaves the devil alone', () => {
    const w = armed();
    const s = w.state;
    const id = 3;
    s.team[id] = 1; s.hp[id] = 50; s.w[id] = 20; s.h[id] = 20; s.x[id] = A(w, TrapF.x); s.y[id] = A(w, TrapF.y);
    devilMeleeHit(s, new EventSink(0), id, false);
    expect(A(w, TrapF.armAt)).toBe(-DEVIL_HP);
  });

  it('flag on: expires after its life', () => {
    const w = armed();
    const sink = new EventSink(now(w.state));
    for (let i = 0; i < DEVIL_LIFE_TICKS + 2; i++) {
      w.state.x[1] = 900; w.state.y[1] = 360;
      run(w, true, sink);
      advanceGameClock(w.state);
    }
    expect(A(w, TrapF.kind)).toBe(0);
    expect(sink.events.some((e) => e.kind === SimEventKind.trapTriggered && e['reason'] === TrapReason.timeout)).toBe(true);
  });

  it('flag off: plain Gust, shots pass; the shipped default equals flag on and differs from off', () => {
    const w = duel();
    plant(w, false);
    const x = duel();
    plant(x);
    const y = duel();
    plant(y, true);
    expect(hash(x.state)).toBe(hash(y.state));
    expect(hash(w.state)).not.toBe(hash(x.state));
    expect(A(w, TrapF.endAt)).toBe(now(w.state) + TRAP_ARM_TICKS + 150);
    expect(devilBlocks(w.state, new EventSink(0), shotOn(w, 40), false)).toBe(false);
  });
});
