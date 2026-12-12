import { describe, expect, it } from 'vitest';
import {
  EMBER_FLUTTER_ENABLED, FLUTTER_TITHE_HP, FLUTTER_COOLDOWN_TICKS, FLUTTER_DAMAGE, FLUTTER_HALF_DAMAGE, FLUTTER_LIFE_TICKS, TRAP_ARM_TICKS, TRAP_COOLDOWN_TICKS, TrapKind,
  TrapReason,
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
import { douseFlutters, flutterPops } from './trap-flutter';

const T = (slot: number, f: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE + f;
const A = (w: SimWorld, f: number): number => w.state.arcade[T(0, f)] ?? 0;

function duel(): SimWorld {
  const setup: MatchSetup = {
    simVersion: 149, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('fiara'), xp: 1 }],
    p2: [{ character: characterId('cyclonius'), xp: 1 }],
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

function plant(w: SimWorld, flutter?: boolean): void {
  const s = w.state;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressTick + Press.trap] = now(s) + 1;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] = (s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] ?? 0) & ~(1 << Press.trap);
  const sink = new EventSink(now(s));
  if (flutter === undefined) castTrap(w, sink, 0);
  else castTrap(w, sink, 0, false, false, false, false, false, false, false, false, false, flutter);
}

function run(w: SimWorld, flutter: boolean, sink: EventSink = new EventSink(now(w.state))): void {
  stepTraps(w, sink, false, false, false, false, false, false, false, false, false, flutter);
}

function armed(): SimWorld {
  const w = duel();
  plant(w, true);
  for (let i = 0; i <= TRAP_ARM_TICKS; i++) { run(w, true); advanceGameClock(w.state); }
  run(w, true);
  return w;
}

describe('Ember Flutter (Fiara slot 3, live since SIM_VERSION 156)', () => {
  it('ships live', () => {
    expect(EMBER_FLUTTER_ENABLED).toBe(true);
  });

  it('live defaults (no flag argument): casting takes the tithe, sets the flutter cooldown, and the bomb chases', () => {
    const w = duel();
    const before = w.state.hp[0] ?? 0;
    const g = now(w.state);
    plant(w);
    expect(w.state.hp[0]).toBe(before - FLUTTER_TITHE_HP);
    expect(w.state.arcade[0 * ARCADE_E + ArcadeE.trapReadyAt]).toBe(g + FLUTTER_COOLDOWN_TICKS);
    for (let i = 0; i <= TRAP_ARM_TICKS + 20; i++) { stepTraps(w, new EventSink(now(w.state))); advanceGameClock(w.state); }
    expect(A(w, TrapF.kind)).toBe(TrapKind.fireBomb);
    expect(A(w, TrapF.x)).toBeGreaterThan(300);
  });

  it('live defaults: a water shot douses it and another shot pops it, without a flag argument', () => {
    const w = armed();
    const sink = new EventSink(now(w.state));
    douseFlutters(w.state, sink, 1, A(w, TrapF.x) + 5, A(w, TrapF.y) + 5, 10, 10);
    expect(A(w, TrapF.kind)).toBe(0);
    expect(sink.events.some((e) => e.kind === SimEventKind.trapTriggered && e['reason'] === TrapReason.doused)).toBe(true);
    const f = armed();
    f.state.team[2] = 1; f.state.owner[2] = 1; f.state.w[2] = 10; f.state.h[2] = 10;
    f.state.x[2] = A(f, TrapF.x) + 5; f.state.y[2] = A(f, TrapF.y) + 5;
    expect(flutterPops(f, new EventSink(0), 2)).toBe(true);
  });

  it('flag on: a fire bomb with life 200 and cooldown 500', () => {
    const w = duel();
    const g = now(w.state);
    plant(w, true);
    expect(A(w, TrapF.kind)).toBe(TrapKind.fireBomb);
    expect(A(w, TrapF.endAt)).toBe(g + TRAP_ARM_TICKS + FLUTTER_LIFE_TICKS);
    expect(w.state.arcade[0 * ARCADE_E + ArcadeE.trapReadyAt]).toBe(g + FLUTTER_COOLDOWN_TICKS);
  });

  it('flag on: flutters toward the foe', () => {
    const w = armed();
    const x0 = A(w, TrapF.x);
    for (let i = 0; i < 20; i++) { run(w, true); advanceGameClock(w.state); }
    expect(A(w, TrapF.x)).toBeGreaterThan(x0);
    expect(A(w, TrapF.kind)).toBe(TrapKind.fireBomb);
  });

  it('flag on: bursts on the foe once it reaches them', () => {
    const w = armed();
    const sink = new EventSink(now(w.state));
    for (let i = 0; i < 400 && A(w, TrapF.kind) !== 0; i++) { run(w, true, sink); advanceGameClock(w.state); }
    expect(A(w, TrapF.kind)).toBe(0);
    expect(sink.events.some((e) => e.kind === SimEventKind.trapTriggered && e['reason'] === TrapReason.overlap)).toBe(true);
    expect(w.state.hp[1]).toBeLessThan(10_000);
  });

  it('flag on: pops on a foe shot with a half burst and removes it', () => {
    const w = armed();
    const s = w.state;
    s.x[1] = A(w, TrapF.x); s.y[1] = A(w, TrapF.y);
    const id = 2;
    s.team[id] = 1; s.owner[id] = 1; s.hp[id] = 5; s.w[id] = 10; s.h[id] = 10;
    s.x[id] = A(w, TrapF.x) + 5; s.y[id] = A(w, TrapF.y) + 5;
    const sink = new EventSink(now(s));
    expect(flutterPops(w, sink, id, true)).toBe(true);
    expect(A(w, TrapF.kind)).toBe(0);
    expect(sink.events.some((e) => e.kind === SimEventKind.trapTriggered && e['reason'] === TrapReason.broken)).toBe(true);
    expect(FLUTTER_HALF_DAMAGE).toBeLessThan(FLUTTER_DAMAGE);
    expect(s.hp[1]).toBeLessThan(10_000);
  });

  it('flag on: expires after its life', () => {
    const w = armed();
    const sink = new EventSink(now(w.state));
    for (let i = 0; i < FLUTTER_LIFE_TICKS + 2 && A(w, TrapF.kind) !== 0; i++) {
      w.state.x[1] = 1500; w.state.y[1] = 900;
      run(w, true, sink);
      advanceGameClock(w.state);
    }
    expect(A(w, TrapF.kind)).toBe(0);
    expect(sink.events.some((e) => e.kind === SimEventKind.trapTriggered)).toBe(true);
  });

  it('flag on: a water shot douses it (reason doused, no damage); a fire shot still pops it', () => {
    const w = armed();
    const s = w.state;
    s.x[1] = A(w, TrapF.x); s.y[1] = A(w, TrapF.y);
    const hp = s.hp[1];
    const sink = new EventSink(now(s));
    const sx = A(w, TrapF.x) + 5;
    const sy = A(w, TrapF.y) + 5;
    douseFlutters(s, sink, 0, sx, sy, 10, 10, true); // own team: untouched
    douseFlutters(s, sink, 1, sx, sy, 10, 10, false); // flag off: untouched
    expect(A(w, TrapF.kind)).toBe(TrapKind.fireBomb);
    douseFlutters(s, sink, 1, sx, sy, 10, 10, true);
    expect(A(w, TrapF.kind)).toBe(0);
    const ev = sink.events.filter((e) => e.kind === SimEventKind.trapTriggered);
    expect(ev.length).toBe(1);
    expect(ev[0]?.['reason']).toBe(TrapReason.doused);
    expect(s.hp[1]).toBe(hp);
    const f = armed(); // a fire shot (no douse call) still pops it
    f.state.x[1] = A(f, TrapF.x); f.state.y[1] = A(f, TrapF.y);
    f.state.team[2] = 1; f.state.owner[2] = 1; f.state.w[2] = 10; f.state.h[2] = 10;
    f.state.x[2] = A(f, TrapF.x) + 5; f.state.y[2] = A(f, TrapF.y) + 5;
    expect(flutterPops(f, new EventSink(0), 2, true)).toBe(true);
    expect(f.state.hp[1]).toBeLessThan(10_000);
  });

  it('flag off: plain Fire Bomb, shots pass, hash differs from the live (default) run', () => {
    const w = duel();
    plant(w, false);
    const x = duel();
    plant(x);
    expect(hash(w.state)).not.toBe(hash(x.state));
    expect(w.state.arcade[0 * ARCADE_E + ArcadeE.trapReadyAt]).toBe(now(w.state) + TRAP_COOLDOWN_TICKS);
    expect(flutterPops(w, new EventSink(0), 2, false)).toBe(false);
  });

  it('casting costs FLUTTER_TITHE_HP, never below 1, and nothing with the flag off', () => {
    const on = duel();
    const before = on.state.hp[0] ?? 0;
    plant(on, true);
    expect(on.state.hp[0]).toBe(before - FLUTTER_TITHE_HP);
    const low = duel();
    low.state.hp[0] = 3;
    plant(low, true);
    expect(low.state.hp[0]).toBe(1);
    const off = duel();
    const h = off.state.hp[0] ?? 0;
    plant(off, false);
    expect(off.state.hp[0]).toBe(h);
  });
});
