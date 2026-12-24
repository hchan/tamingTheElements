import { describe, expect, it } from 'vitest';
import { TRAP_ARM_TICKS, TRAP_BOX_PX, TRAP_TRIGGER_PX, TrapKind, TrapReason } from '../../../data/arcade';
import { MINION_HERO_ROWS, MINION_ROWS, type MinionRow } from '../../../data/arcade-minions';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { advanceGameClock, now } from '../../clock';
import { Cmd } from '../../commands';
import { EventSink, SimEventKind, type SimEvent } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, ArcadeW, TRAP_STRIDE, TRAP_TABLE, TrapF } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { deathSystem } from '../death';
import { controlledId } from '../movement';
import { restSystem } from '../rest';
import { Press } from './buffer';
import { skipIntro } from './round-testkit';
import { castTrap, stepTraps } from './trap';

/** Mote Swarm reach and rules (mote-swarm-cleanse-reach-1224), on the real wispera row. */
const SWARM = MINION_ROWS[MINION_HERO_ROWS['wispera'] ?? 0] as MinionRow;
const T = (f: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + f;
const A = (w: SimWorld, f: number): number => w.state.arcade[T(f)] ?? 0;
const E = (id: number, f: number): number => id * ARCADE_E + f;

/** An arcade fight on a bare stage with both teams far apart. Ids run through `p1` then `p2`. */
function match(p1: readonly string[], p2: readonly string[]): SimWorld {
  const setup: MatchSetup = {
    simVersion: 149, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: p1.map((c) => ({ character: characterId(c), xp: 1 })),
    p2: p2.map((c) => ({ character: characterId(c), xp: 1 })),
  };
  const w = skipIntro(createMatch(setup));
  const s = w.state;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 0;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  s.x[0] = 600; s.y[0] = 400; s.dir[0] = 0;
  const foe = p1.length;
  s.x[foe] = 1400; s.y[foe] = 400; s.dir[foe] = 4;
  return w;
}

/** One trap pass with the real hero-to-row map (every other flag at its default). */
function trapPass(w: SimWorld, sink: EventSink = new EventSink(now(w.state))): EventSink {
  const U = undefined;
  stepTraps(w, sink, U, U, U, U, U, U, U, U, U, U, U, MINION_HERO_ROWS);
  return sink;
}

/** `team` presses Trap and casts with the real map. */
function plant(w: SimWorld, team: number): void {
  const s = w.state;
  s.arcade[ARCADE_TEAM_BASE + team * ARCADE_T + ArcadeT.pressTick + Press.trap] = now(s) + 1;
  const U = undefined;
  castTrap(w, new EventSink(now(s)), team, U, U, U, U, U, U, U, U, U, false, U, MINION_HERO_ROWS);
}

/** Hand-places an armed swarm of `owner` (on `team`) at (`x`, `y`) whose next trap pass is a strike tick. */
function placeSwarm(w: SimWorld, team: number, owner: number, x: number, y: number): void {
  const a = w.state.arcade;
  a[T(TrapF.kind)] = TrapKind.minion;
  a[T(TrapF.team)] = team;
  a[T(TrapF.owner)] = owner;
  a[T(TrapF.x)] = x;
  a[T(TrapF.y)] = y;
  a[T(TrapF.armAt)] = -SWARM.hp;
  a[T(TrapF.endAt)] = now(w.state) + SWARM.life - SWARM.strikeEvery;
}

type Side = 'left' | 'right' | 'above' | 'below' | 'corner';
const SIDES: readonly Side[] = ['left', 'right', 'above', 'below', 'corner'];

/** The swarm position `gap` px clear of hero 0's box on `side` (negative: overlapping). */
function beside(w: SimWorld, side: Side, gap: number): readonly [number, number] {
  const s = w.state;
  const x = s.x[0] ?? 0;
  const y = s.y[0] ?? 0;
  const left = x - TRAP_BOX_PX - gap;
  const right = x + (s.w[0] ?? 0) + gap;
  const above = y - TRAP_BOX_PX - gap;
  const below = y + (s.h[0] ?? 0) + gap;
  if (side === 'left') return [left, y];
  if (side === 'right') return [right, y];
  if (side === 'above') return [x, above];
  if (side === 'below') return [x, below];
  return [right, below];
}

/** True when hero 0, pressing Cleanse, ends a foe swarm resting at (`x`, `y`). */
function cleanseEnds(x: number, y: number): boolean {
  const w = match(['pax'], ['wispera']);
  placeSwarm(w, 1, 1, x, y);
  const evs = step(w, [Cmd.cleanse, 0]);
  expect(evs.some((e) => e.kind === SimEventKind.cleanse)).toBe(true);
  return A(w, TrapF.kind) === 0;
}

describe('Cleanse reaches exactly as far as the swarm touch', () => {
  it.each(SIDES)('%s: a swarm one pixel inside the touch reach is dispersed', (side) => {
    const [x, y] = beside(match(['pax'], ['wispera']), side, TRAP_TRIGGER_PX - 1);
    expect(cleanseEnds(x, y)).toBe(true);
  });

  it.each(SIDES)('%s: a swarm at the touch reach (just outside) stays', (side) => {
    const [x, y] = beside(match(['pax'], ['wispera']), side, TRAP_TRIGGER_PX);
    expect(cleanseEnds(x, y)).toBe(false);
  });

  it.each(SIDES)('%s: wherever the real touch lands, a Cleanse ends the swarm, and nowhere else', (side) => {
    const touched: boolean[] = [];
    const ended: boolean[] = [];
    for (let gap = 0; gap <= TRAP_TRIGGER_PX + 2 * SWARM.stepPx; gap++) {
      const w = match(['pax'], ['wispera']);
      placeSwarm(w, 1, 1, ...beside(w, side, gap));
      const before = w.state.hp[0] ?? 0;
      trapPass(w); // the swarm chases, then touches: compare at the position it touched from
      touched.push((w.state.hp[0] ?? 0) < before);
      ended.push(cleanseEnds(A(w, TrapF.x), A(w, TrapF.y)));
    }
    expect(new Set(touched)).toEqual(new Set([true, false]));
    expect(ended).toEqual(touched);
  });
});

describe('Mote Swarm rules', () => {
  it('steals nothing from an invulnerable foe', () => {
    const run = (invulnerable: boolean): number[] => {
      const w = match(['pax'], ['wispera']);
      const s = w.state;
      s.hp[1] = 50;
      const foeHp = s.hp[0] ?? 0;
      if (invulnerable) s.arcade[E(0, ArcadeE.invulnUntil)] = now(s) + 100;
      placeSwarm(w, 1, 1, s.x[0] ?? 0, s.y[0] ?? 0);
      trapPass(w);
      return [foeHp - (s.hp[0] ?? 0), (s.hp[1] ?? 0) - 50, A(w, TrapF.kind)];
    };
    expect(run(false)).toEqual([SWARM.steal, SWARM.steal, TrapKind.minion]);
    expect(run(true)).toEqual([0, 0, TrapKind.minion]);
  });

  it('2v2: a knocked-out owner takes the swarm with it, and the living partner does not inherit it', () => {
    const w = match(['wispera', 'cyclonius'], ['pax', 'sindarosa']);
    const s = w.state;
    const foe = 2;
    plant(w, 0);
    expect(A(w, TrapF.kind)).toBe(TrapKind.minion);
    for (let i = 0; i <= TRAP_ARM_TICKS; i++) { trapPass(w); advanceGameClock(s); }
    expect(A(w, TrapF.armAt)).toBe(-SWARM.hp);

    // The KO as the tick runs it: death (after the trap pass) swaps the partner in, then rest.
    s.hp[0] = 0;
    deathSystem(w, [0, 0], new EventSink(now(s)));
    restSystem(w);
    expect(controlledId(w, 0)).toBe(1);
    const hp = [s.hp[0], s.hp[1], s.hp[foe]];
    s.x[foe] = A(w, TrapF.x);
    s.y[foe] = A(w, TrapF.y);
    const events: SimEvent[] = [];
    for (let i = 0; i < 2 * SWARM.strikeEvery; i++) {
      advanceGameClock(s);
      events.push(...trapPass(w).events);
    }
    expect(A(w, TrapF.kind)).toBe(0);
    expect(events).toMatchObject([{ kind: SimEventKind.trapTriggered, sourceId: 0, trap: TrapKind.minion, reason: TrapReason.doused }]);
    expect([s.hp[0], s.hp[1], s.hp[foe]]).toEqual(hp);
  });

  it('a swarm that is not armed yet survives a Cleanse over it, then arms', () => {
    const w = match(['pax'], ['wispera']);
    const s = w.state;
    plant(w, 1);
    const armAt = A(w, TrapF.armAt);
    expect(A(w, TrapF.kind)).toBe(TrapKind.minion);
    expect(armAt).toBeGreaterThan(now(s) + 1);
    s.x[0] = A(w, TrapF.x);
    s.y[0] = A(w, TrapF.y);
    const evs = step(w, [Cmd.cleanse, 0]);
    expect(evs.some((e) => e.kind === SimEventKind.cleanse)).toBe(true);
    expect([A(w, TrapF.kind), A(w, TrapF.armAt)]).toEqual([TrapKind.minion, armAt]);
    s.x[0] = 100;
    while (now(s) <= armAt) { trapPass(w); advanceGameClock(s); }
    expect(A(w, TrapF.armAt)).toBe(-SWARM.hp);
  });
});
