import { describe, expect, it } from 'vitest';
import { MINION_HERO_ROWS, MINION_ROWS, NO_MINIONS, type MinionRow } from '../../../data/arcade-minions';
import { TRAP_ARM_TICKS, TRAP_CAST_TICKS, TRAP_COOLDOWN_TICKS, TrapKind, TrapReason } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { advanceGameClock, now } from '../../clock';
import { EventSink, SimEventKind } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_E, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, ArcadeW, EntityFlag, TRAP_STRIDE, TRAP_TABLE, TrapF } from '../../state';
import type { SimWorld } from '../../world';
import { Press } from './buffer';
import { skipIntro } from './round-testkit';
import { inTrapRecovery, trapCooldownTicks } from './stun';
import { castTrap, stepTraps } from './trap';
import { minionRowOf, minionStrikeDue } from './trap-minion';

const ROW = MINION_ROWS[1] as MinionRow;
const FIARA = { fiara: 1 };
const T = (slot: number, f: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE + f;
const A = (w: SimWorld, f: number, slot = 0): number => w.state.arcade[T(slot, f)] ?? 0;

function duel(p1 = 'fiara'): SimWorld {
  const setup: MatchSetup = {
    simVersion: 149, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(p1), xp: 1 }],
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

/** Presses Trap for team 0 and casts with the given minion map (every dark flag at its default). */
function plant(w: SimWorld, minions?: Readonly<Record<string, number>>): void {
  const s = w.state;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressTick + Press.trap] = now(s) + 1;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] = (s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] ?? 0) & ~(1 << Press.trap);
  const U = undefined;
  castTrap(w, new EventSink(now(s)), 0, U, U, U, U, U, U, U, U, U, false, U, minions); // Ember Flutter off (live since 156): plain Fire Bomb
}

function run(w: SimWorld, sink: EventSink = new EventSink(now(w.state)), minions: Readonly<Record<string, number>> = FIARA): void {
  const U = undefined;
  stepTraps(w, sink, U, U, U, U, U, U, U, U, U, U, U, minions);
}

function armed(): SimWorld {
  const w = duel();
  plant(w, FIARA);
  for (let i = 0; i <= TRAP_ARM_TICKS; i++) { run(w); advanceGameClock(w.state); }
  return w;
}

describe('minion step (kind 6)', () => {
  it('finds a row only through the map', () => {
    const w = duel();
    expect(minionRowOf(w.state, 0, FIARA)).toBe(ROW);
    expect(minionRowOf(w.state, 0, {})).toBeUndefined();
    expect(minionRowOf(w.state, 0)).toBeUndefined();
    expect(minionRowOf(w.state, 0, { fiara: 0 })).toBeUndefined();
  });

  it('moves exactly stepPx toward the foe and stays in the arena', () => {
    const w = armed();
    const x0 = A(w, TrapF.x);
    const y0 = A(w, TrapF.y);
    run(w);
    expect(A(w, TrapF.x)).toBe(x0 + ROW.stepPx);
    expect(A(w, TrapF.y)).toBe(y0 + ROW.stepPx);
    w.state.x[1] = 99_999; w.state.y[1] = 99_999;
    for (let i = 0; i < 30; i++) { run(w); advanceGameClock(w.state); }
    const ar = w.arena;
    expect(A(w, TrapF.x)).toBeLessThanOrEqual(ar.x + ar.w);
    expect(A(w, TrapF.y)).toBeLessThanOrEqual(ar.y + ar.h);
    expect(A(w, TrapF.kind)).toBe(TrapKind.minion);
  });

  it('does not move before arming and announces arming once', () => {
    const w = duel();
    plant(w, FIARA);
    const x0 = A(w, TrapF.x);
    const sink = new EventSink(now(w.state));
    for (let i = 0; i < TRAP_ARM_TICKS; i++) { run(w, sink); advanceGameClock(w.state); }
    expect(A(w, TrapF.x)).toBe(x0);
    expect(sink.events.some((e) => e.kind === SimEventKind.trapArmed)).toBe(false);
    run(w, sink);
    expect(sink.events.filter((e) => e.kind === SimEventKind.trapArmed)).toHaveLength(1);
  });

  it('is freed with timeout at endAt', () => {
    const w = armed();
    const sink = new EventSink(now(w.state));
    while (now(w.state) < A(w, TrapF.endAt)) { run(w, sink); advanceGameClock(w.state); }
    run(w, sink);
    expect(A(w, TrapF.kind)).toBe(0);
    expect(sink.events.find((e) => e.kind === SimEventKind.trapTriggered)?.['reason']).toBe(TrapReason.timeout);
  });

  it('is freed with doused when its owner is at 0 hp', () => {
    const w = armed();
    w.state.hp[0] = 0;
    const sink = new EventSink(now(w.state));
    run(w, sink);
    expect(A(w, TrapF.kind)).toBe(0);
    expect(sink.events.find((e) => e.kind === SimEventKind.trapTriggered)?.['reason']).toBe(TrapReason.doused);
  });
});

describe('minion strike', () => {
  /** Steps `n` ticks with the foe parked on the minion (or far away); returns the ticks (offset from arming) on which its hp dropped. */
  function strikes(near: boolean, n: number): { ticks: number[]; drops: number[] } {
    const w = armed();
    const armTick = A(w, TrapF.endAt) - ROW.life;
    const ticks: number[] = [];
    const drops: number[] = [];
    for (let i = 0; i < n; i++) {
      w.state.x[1] = near ? A(w, TrapF.x) : 99_000;
      w.state.y[1] = near ? A(w, TrapF.y) : 99_000;
      const before = w.state.hp[1] ?? 0;
      run(w);
      const lost = before - (w.state.hp[1] ?? 0);
      if (lost > 0) { ticks.push(now(w.state) - armTick); drops.push(lost); }
      advanceGameClock(w.state);
    }
    return { ticks, drops };
  }

  it('hurts the foe in reach every strikeEvery ticks after arming', () => {
    const { ticks, drops } = strikes(true, ROW.strikeEvery * 3 + 5);
    expect(ticks).toEqual([ROW.strikeEvery, ROW.strikeEvery * 2, ROW.strikeEvery * 3]);
    expect(new Set(drops).size).toBe(1);
    expect(drops[0]).toBeGreaterThan(0);
  });

  it('never strikes a foe out of reach', () => {
    expect(strikes(false, ROW.strikeEvery * 3 + 5).ticks).toEqual([]);
  });
});

describe('minion cast wiring', () => {
  it('a row plants kind 6 with row life, cooldown and tithe', () => {
    const w = duel();
    const g = now(w.state);
    const hp = w.state.hp[0] ?? 0;
    plant(w, FIARA);
    expect(A(w, TrapF.kind)).toBe(TrapKind.minion);
    expect(A(w, TrapF.endAt)).toBe(g + TRAP_ARM_TICKS + ROW.life);
    expect(w.state.arcade[0 * ARCADE_E + ArcadeE.trapReadyAt]).toBe(g + ROW.cooldown);
    expect(w.state.hp[0]).toBe(hp - ROW.tithe);
  });

  it('the tithe never drops the owner below 1 hp', () => {
    const w = duel();
    w.state.hp[0] = 3;
    plant(w, FIARA);
    expect(A(w, TrapF.kind)).toBe(TrapKind.minion);
    expect(w.state.hp[0]).toBe(1);
  });

  it('is refused at the cap of live traps', () => {
    const w = duel();
    for (let slot = 0; slot < Math.min(ROW.cap, 2); slot++) {
      w.state.arcade[T(slot, TrapF.kind)] = TrapKind.puddle;
      w.state.arcade[T(slot, TrapF.team)] = 0;
      w.state.arcade[T(slot, TrapF.x)] = 1500 + slot * 200;
      w.state.arcade[T(slot, TrapF.y)] = 900;
    }
    const hp = w.state.hp[0] ?? 0;
    plant(w, FIARA);
    expect(A(w, TrapF.kind, Math.min(ROW.cap, 2))).toBe(0);
    expect(w.state.hp[0]).toBe(hp);
  });

  it('the same call with an empty map plants the Fire Bomb and leaves hp alone', () => {
    const w = duel();
    const hp = w.state.hp[0] ?? 0;
    plant(w, {});
    expect(A(w, TrapF.kind)).toBe(TrapKind.fireBomb);
    expect(w.state.hp[0]).toBe(hp);
    expect(w.state.arcade[0 * ARCADE_E + ArcadeE.trapReadyAt]).toBe(now(w.state) + TRAP_COOLDOWN_TICKS);
  });

  it('cooldown and the walk lock follow the row only with the map', () => {
    const w = duel();
    const s = w.state;
    expect(trapCooldownTicks(s, 0, undefined, undefined, FIARA)).toBe(ROW.cooldown);
    expect(trapCooldownTicks(s, 0)).toBe(TRAP_COOLDOWN_TICKS);
    s.arcade[ArcadeE.trapReadyAt] = now(s) + ROW.cooldown;
    expect(inTrapRecovery(s, 0, undefined, undefined, FIARA)).toBe(true);
    s.arcade[ArcadeE.trapReadyAt] = now(s) + ROW.cooldown - TRAP_CAST_TICKS;
    expect(inTrapRecovery(s, 0, undefined, undefined, FIARA)).toBe(false);
  });
});

describe('minionStrikeDue (strike rhythm)', () => {
  it('strikes every strikeEvery ticks after arming, never on the arming tick', () => {
    expect(ROW.strikeEvery).toBe(50);
    const hits = [];
    for (let t = 100; t <= 300; t++) if (minionStrikeDue(100, t, ROW)) hits.push(t);
    expect(hits).toEqual([150, 200, 250, 300]);
    expect(minionStrikeDue(100, 99, ROW)).toBe(false);
  });
  it('an empty row or a missing row never strikes', () => {
    const empty = MINION_ROWS[0] as MinionRow;
    for (let t = 0; t <= 200; t++) expect(minionStrikeDue(0, t, empty)).toBe(false);
    expect(minionStrikeDue(0, 50, undefined)).toBe(false);
    expect(minionStrikeDue(0, 50, { ...ROW, damage: 0 })).toBe(false);
  });
});

/** A duel planted with `map` and run through the arming tick. */
function armedAs(hero: string, map: Readonly<Record<string, number>>): SimWorld {
  const w = duel(hero);
  plant(w, map);
  for (let i = 0; i <= TRAP_ARM_TICKS; i++) { run(w, undefined, map); advanceGameClock(w.state); }
  return w;
}

/** Runs the minion's whole life with the foe parked on it (or far away); returns what the pass emitted. */
function wholeLife(w: SimWorld, map: Readonly<Record<string, number>>, near = true): EventSink {
  const sink = new EventSink(now(w.state));
  for (let i = 0; i < 1000 && A(w, TrapF.kind) !== 0; i++) {
    w.state.x[1] = near ? A(w, TrapF.x) : 99_000;
    w.state.y[1] = near ? A(w, TrapF.y) : 99_000;
    run(w, sink, map);
    advanceGameClock(w.state);
  }
  return sink;
}

describe('Mote Swarm (wispera row)', () => {
  const swarm = (): SimWorld => armedAs('wispera', MINION_HERO_ROWS);
  const foeBlock = (w: SimWorld): number[] => Array.from(w.state.arcade.slice(ARCADE_E, 2 * ARCADE_E));

  it('moves at most 10 hp from the foe to the owner over its life, with no hit and no stun', () => {
    const w = swarm();
    w.state.hp[0] = 50;
    const before = foeBlock(w);
    const sink = wholeLife(w, MINION_HERO_ROWS);
    expect(w.state.hp[1]).toBe(10_000 - 10);
    expect(w.state.hp[0]).toBe(60);
    expect(foeBlock(w)).toEqual(before);
    expect(sink.events.map((e) => [e.kind, e['reason']])).toEqual([[SimEventKind.trapTriggered, TrapReason.timeout]]);
  });

  it('never takes the foe below 1 and gives the owner only what it took', () => {
    for (const [foeHp, moved] of [[3, 2], [1, 0]] as const) {
      const w = swarm();
      w.state.hp[0] = 50;
      w.state.hp[1] = foeHp;
      wholeLife(w, MINION_HERO_ROWS);
      expect(w.state.hp[1]).toBe(1);
      expect(w.state.hp[0]).toBe(50 + moved);
    }
  });

  it('never heals the owner past maxHp', () => {
    const w = swarm();
    w.state.hp[0] = (w.state.maxHp[0] ?? 0) - 3;
    wholeLife(w, MINION_HERO_ROWS);
    expect(w.state.hp[0]).toBe(w.state.maxHp[0]);
    expect(w.state.hp[1]).toBe(10_000 - 10);
  });

  it('a benched owner keeps the swarm to its expiry and heals only up to restCap', () => {
    const w = swarm();
    w.state.flags[0] = (w.state.flags[0] ?? 0) | EntityFlag.benched;
    w.state.restCap[0] = 55;
    w.state.hp[0] = 50;
    const sink = wholeLife(w, MINION_HERO_ROWS);
    expect(w.state.hp[0]).toBe(55);
    expect(w.state.hp[1]).toBe(10_000 - 10);
    expect(sink.events.at(-1)?.['reason']).toBe(TrapReason.timeout);
  });

  it('takes nothing from a foe out of reach', () => {
    const w = swarm();
    w.state.hp[0] = 50;
    wholeLife(w, MINION_HERO_ROWS, false);
    expect(w.state.hp[1]).toBe(10_000);
    expect(w.state.hp[0]).toBe(50);
  });

  it('the shipped default map: wispera plants the swarm and pays its tithe (live since SIM_VERSION 184)', () => {
    const w = duel('wispera');
    const hp = w.state.hp[0] ?? 0;
    plant(w);
    expect(A(w, TrapF.kind)).toBe(TrapKind.minion);
    expect(w.state.hp[0]).toBe(hp - 4);
  });

  it('with the empty map (the switch off) wispera plants no swarm and pays nothing', () => {
    const w = duel('wispera');
    const hp = w.state.hp[0] ?? 0;
    plant(w, NO_MINIONS);
    expect(A(w, TrapF.kind)).not.toBe(TrapKind.minion);
    expect(w.state.hp[0]).toBe(hp);
  });
});

describe('minion cost (no upkeep drain)', () => {
  it.each([['fiara', FIARA], ['wispera', MINION_HERO_ROWS]] as const)('%s pays only the one-off tithe over a whole life', (hero, map) => {
    const w = duel(hero);
    const hp = w.state.hp[0] ?? 0;
    plant(w, map);
    const tithe = minionRowOf(w.state, 0, map)?.tithe ?? 0;
    expect(tithe).toBeGreaterThan(0);
    wholeLife(w, map, false);
    expect(w.state.hp[0]).toBe(hp - tithe);
  });
});
