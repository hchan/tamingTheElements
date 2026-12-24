import { describe, expect, it } from 'vitest';
import { MINION_ROWS, MINION_UPKEEP_INTERVAL_TICKS, MINION_UPKEEP_PER_SECOND, type MinionRow } from '../../../data/arcade-minions';
import { TRAP_ARM_TICKS, TRAP_CAST_TICKS, TRAP_COOLDOWN_TICKS, TrapKind, TrapReason } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { advanceGameClock, now } from '../../clock';
import { EventSink, SimEventKind } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_E, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, ArcadeW, TRAP_STRIDE, TRAP_TABLE, TrapF } from '../../state';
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

describe('minion step (dark kind 6)', () => {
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

describe('minion strike (dark)', () => {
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

describe('minion cast wiring (dark)', () => {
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

describe('minionStrikeDue (dark strike rhythm)', () => {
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

describe('minion upkeep drain (dark)', () => {
  const UP = MINION_UPKEEP_PER_SECOND;
  const toBoundary = (w: SimWorld, map: Readonly<Record<string, number>>): void => {
    while (now(w.state) % MINION_UPKEEP_INTERVAL_TICKS !== 1) { run(w, undefined, map); advanceGameClock(w.state); }
  };

  it('drains the owner by the upkeep at each interval while a minion lives', () => {
    const w = armed();
    toBoundary(w, FIARA);
    w.state.hp[0] = 100;
    const seen: number[] = [];
    for (let i = 0; i < MINION_UPKEEP_INTERVAL_TICKS * 2; i++) { advanceGameClock(w.state); run(w); seen.push(w.state.hp[0]); }
    expect(seen.filter((h, i) => h !== (i === 0 ? 100 : seen[i - 1])).length).toBe(2);
    expect(seen[seen.length - 1]).toBe(100 - 2 * UP);
  });

  it('stops once the minion is gone', () => {
    const w = armed();
    w.state.arcade.fill(0, T(0, 0), T(0, 0) + TRAP_STRIDE);
    w.state.hp[0] = 100;
    for (let i = 0; i < MINION_UPKEEP_INTERVAL_TICKS * 2; i++) { advanceGameClock(w.state); run(w); }
    expect(w.state.hp[0]).toBe(100);
  });

  it('floors at 1 hp', () => {
    const w = armed();
    toBoundary(w, FIARA);
    w.state.hp[0] = 2;
    for (let i = 0; i < MINION_UPKEEP_INTERVAL_TICKS * 3; i++) { advanceGameClock(w.state); run(w); }
    expect(w.state.hp[0]).toBe(1);
  });

  it('flag off (shipped empty map): nothing plants, hp unchanged', () => {
    const w = duel();
    plant(w);
    w.state.hp[0] = 100;
    for (let i = 0; i < MINION_UPKEEP_INTERVAL_TICKS * 3; i++) { run(w, undefined, {}); advanceGameClock(w.state); }
    expect(w.state.hp[0]).toBe(100);
  });
});
