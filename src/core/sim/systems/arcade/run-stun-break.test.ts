import { describe, expect, it } from 'vitest';
import { METER_MAX, RUN_BREAK_HOLD_TICKS, RUN_INVULN_TICKS, RunEnd, STUN_IMMUNE_TICKS, SUPER_COMBO_STUN_CAP_TICKS } from '../../../data/arcade';
import { createObservationView } from '../../../agents/observation';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS, type SimFlags } from '../../../flags';
import { isFrozen, now } from '../../clock';
import { Cmd, type Command } from '../../commands';
import { EventSink, SimEventKind, type SimEvent } from '../../events';
import { hash } from '../../hash';
import { createMatch, type MatchSetup } from '../../match';
import { createSnapshotBuf, restore, snapshot } from '../../snapshot';
import { createRenderView } from '../../view';
import { ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, ArcadeW, EntityFlag } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { applyTimedStatus, StatusId } from '../status';
import { runsAway } from './run-move';
import { skipIntro } from './round-testkit';
import { applyStun } from './stun';

const R = Cmd.run;
const E = (f: number, id = 0): number => id * ARCADE_E + f;
const T = (team: number, f: number): number => ARCADE_TEAM_BASE + team * ARCADE_T + f;
const ofKind = (evs: readonly SimEvent[], k: number): SimEvent[] => evs.filter((e) => e.kind === k);

interface DuelOpts {
  readonly p1?: string;
  readonly p2?: string;
  readonly foeX?: number;
  readonly flags?: Partial<SimFlags>;
}

/** `p1` (id 0) at (400, 300) against `p2` (id 1) at (`foeX`, 300), straight into the fight, Run breaking stuns. */
function duel(o: DuelOpts = {}): SimWorld {
  const setup: MatchSetup = {
    simVersion: 24, seed: 9, chapter: 1, difficulty: 1,
    flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, experimentalRunStunBreak: true, ...o.flags },
    p1: [{ character: characterId(o.p1 ?? 'fiara'), xp: 1 }],
    p2: [{ character: characterId(o.p2 ?? 'pax'), xp: 1 }],
  };
  const world = skipIntro(createMatch(setup));
  const s = world.state;
  // A few ticks in: a stun that ends at game tick 0 would read as no stun at all.
  for (let i = 0; i < 5; i++) step(world, [0, 0]);
  s.x[0] = 400; s.y[0] = 300; s.dir[0] = 0;
  s.x[1] = o.foeX ?? 700; s.y[1] = 300; s.dir[1] = 4;
  return world;
}

const at = (w: SimWorld, f: number, id = 0): number => w.state.arcade[E(f, id)] ?? 0;
const stun = (w: SimWorld, ticks = 30): void => { w.state.arcade[E(ArcadeE.stunUntil)] = now(w.state) + ticks; };

function idle(world: SimWorld, n: number, p1: Command = 0): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < n; i++) out.push(...step(world, [p1, 0]));
  return out;
}

/** P2 attacks until a hit lands on P1. */
function hitP1(world: SimWorld): void {
  const hp = world.state.hp[0] ?? 0;
  for (let i = 0; i < 60; i++) {
    step(world, [0, i % 2 === 0 ? Cmd.primary : 0]);
    if ((world.state.hp[0] ?? 0) < hp) return;
  }
  throw new Error('P2 never hit P1');
}

/** The view's read-out for `id`. */
const ready = (w: SimWorld, id = 0): boolean | undefined => createRenderView(w).arcade()?.runBreakReady(id);

/** What a refused press must leave alone. */
const runState = (w: SimWorld): number[] => [at(w, ArcadeE.stunUntil), at(w, ArcadeE.runUntil), at(w, ArcadeE.runReadyAt)];

/** Stuns P1, applies `block`, presses Run and expects nothing to change; without `block` the same press breaks. */
function expectRefused(block: (w: SimWorld) => void, cmd: Command = R, flags: Partial<SimFlags> = {}): void {
  const world = duel({ flags });
  stun(world);
  block(world);
  const before = runState(world);
  expect(ofKind(step(world, [cmd, 0]), SimEventKind.runStarted)).toHaveLength(0);
  expect(runState(world)).toEqual(before);

  const control = duel({ flags });
  stun(control);
  expect(ofKind(step(control, [R, 0]), SimEventKind.runStarted)).toHaveLength(1);
}

describe('run breaks a stun', () => {
  it('a press during the hit-stop starts the run on the first unfrozen tick; one recovered and one comboEnded follow', () => {
    const world = duel({ p2: 'brazgor', foeX: 520 });
    hitP1(world);
    expect(isFrozen(world.state)).toBe(true);
    expect(at(world, ArcadeE.stunUntil)).toBeGreaterThan(now(world.state));
    const evs = [...step(world, [R, 0])];
    while (ofKind(evs, SimEventKind.runStarted).length === 0 && isFrozen(world.state)) evs.push(...step(world, [0, 0]));
    if (ofKind(evs, SimEventKind.runStarted).length === 0) evs.push(...step(world, [0, 0]));
    expect(ofKind(evs, SimEventKind.runStarted)).toHaveLength(1);
    expect(at(world, ArcadeE.stunUntil)).toBeLessThanOrEqual(now(world.state));
    evs.push(...idle(world, 5));
    expect(ofKind(evs, SimEventKind.recovered)).toHaveLength(1);
    expect(ofKind(evs, SimEventKind.comboEnded)).toHaveLength(1);
    expect(at(world, ArcadeE.runUntil)).not.toBe(0);
  });

  it('only a press made after the hit breaks: one buffered before it does not', () => {
    const world = duel();
    world.state.arcade[E(ArcadeE.blockUntil)] = now(world.state) + 1;
    step(world, [R, 0]);
    stun(world);
    expect(ofKind(idle(world, 5), SimEventKind.runStarted)).toHaveLength(0);
    expect(at(world, ArcadeE.stunUntil)).toBeGreaterThan(now(world.state));
    expect(ofKind(step(world, [R, 0]), SimEventKind.runStarted)).toHaveLength(1);
  });

  it('a direction rising with the press does not cancel a break', () => {
    const world = duel();
    stun(world);
    expect(ofKind(step(world, [R | Cmd.up, 0]), SimEventKind.runStarted)).toHaveLength(1);
  });

  it('without the flag a stunned press changes nothing', () => {
    const world = duel({ flags: { experimentalRunStunBreak: false } });
    stun(world);
    const before = runState(world);
    expect(ofKind(step(world, [R, 0]), SimEventKind.runStarted)).toHaveLength(0);
    expect(runState(world)).toEqual(before);
  });

  const REFUSALS: readonly (readonly [string, (w: SimWorld) => void, Command?, Partial<SimFlags>?])[] = [
    ['rooted', (w) => { w.state.arcade[E(ArcadeE.rootUntil)] = now(w.state) + 20; }],
    ['held by crowd control', (w) => applyTimedStatus(w, 0, StatusId.dazed, 1, 30, 0), R, { withCrowdControl: true }],
    ['guarding', () => undefined, R | Cmd.guard],
    ['in its own attack', (w) => { w.state.flags[0] = (w.state.flags[0] ?? 0) | EntityFlag.frozen; }],
    ['recovering from a dash', (w) => { w.state.arcade[E(ArcadeE.dashUntil)] = now(w.state); }],
    ['on cooldown', (w) => { w.state.arcade[E(ArcadeE.runReadyAt)] = now(w.state) + 100; }],
  ];
  for (const [name, block, cmd, flags] of REFUSALS) it(`refuses while ${name}`, () => { expectRefused(block, cmd, flags); });

  it('refuses any stun while the foe\'s Super is running', () => {
    const world = duel({ foeX: 900 });
    world.state.arcade[T(1, ArcadeT.meter)] = METER_MAX;
    step(world, [0, Cmd.super]);
    while (isFrozen(world.state)) step(world, [0, 0]);
    expect(world.state.arcade[T(1, ArcadeT.superState)]).not.toBe(0);
    stun(world);
    expect(ready(world)).toBe(false);
    const evs = step(world, [R, 0]);
    expect(ofKind(evs, SimEventKind.runStarted)).toHaveLength(0);
    expect(at(world, ArcadeE.runUntil)).toBe(0);
    expect(at(world, ArcadeE.runReadyAt)).toBe(0);
    expect(at(world, ArcadeE.stunUntil)).toBeGreaterThan(now(world.state));
    // Control: the same press breaks once no Super runs.
    world.state.arcade[T(1, ArcadeT.superState)] = 0;
    step(world, [0, 0]);
    expect(ready(world)).toBe(true);
    expect(ofKind(step(world, [R, 0]), SimEventKind.runStarted)).toHaveLength(1);
  });

  // Each path that stuns with a Super: the strike (every Super), the rootVictim extension (curomo) and the icicles (morblass).
  it.each(['pax', 'curomo', 'morblass'])('a Super stun by %s keeps Run on cooldown until it ends, also after the Super is over', (p2) => {
    const world = duel({ p2, foeX: 520 });
    const s = world.state;
    s.arcade[T(1, ArcadeT.meter)] = METER_MAX;
    step(world, [0, Cmd.super]);
    let hits = 0;
    let pressedAfter = false;
    for (let i = 0; i < 300; i++) {
      const hp = s.hp[0] ?? 0;
      step(world, [0, 0]);
      if ((s.hp[0] ?? 0) < hp) hits++;
      if (at(world, ArcadeE.stunUntil) <= now(s)) continue;
      expect(at(world, ArcadeE.runReadyAt)).toBeGreaterThanOrEqual(at(world, ArcadeE.stunUntil));
      if (!pressedAfter && !isFrozen(s) && s.arcade[T(1, ArcadeT.superState)] === 0) {
        pressedAfter = true;
        const before = runState(world);
        const buf = createSnapshotBuf(s);
        snapshot(s, buf);
        expect(ready(world)).toBe(false);
        expect(ofKind(step(world, [R, 0]), SimEventKind.runStarted)).toHaveLength(0);
        expect(runState(world)).toEqual(before);
        // Control: only the raised cooldown refuses it.
        restore(s, buf);
        s.arcade[E(ArcadeE.runReadyAt)] = 0;
        expect(ready(world)).toBe(true);
        expect(ofKind(step(world, [R, 0]), SimEventKind.runStarted)).toHaveLength(1);
        restore(s, buf);
      }
    }
    expect(pressedAfter).toBe(true);
    expect(hits).toBeGreaterThanOrEqual(p2 === 'morblass' ? 2 : 1);
  });
});

describe('after a break', () => {
  const broken = (o: DuelOpts = {}): SimWorld => {
    const world = duel(o);
    stun(world);
    expect(ofKind(step(world, [R, 0]), SimEventKind.runStarted)).toHaveLength(1);
    return world;
  };

  it('a plain hit damages but does not stun (stun immunity)', () => {
    const world = broken({ p2: 'brazgor', foeX: 520 });
    world.state.speed[0] = 0;
    const g = now(world.state);
    hitP1(world);
    expect(now(world.state) - g).toBeLessThan(STUN_IMMUNE_TICKS);
    expect(at(world, ArcadeE.stunUntil)).toBeLessThanOrEqual(now(world.state));
  });

  it('a Super keeps the combo stun cap it already used', () => {
    const world = duel();
    stun(world);
    world.state.arcade[E(ArcadeE.comboStunTotal)] = SUPER_COMBO_STUN_CAP_TICKS - 5;
    step(world, [R, 0]);
    idle(world, 1);
    applyStun(world, new EventSink(0), 1, 0, 30, true);
    expect(at(world, ArcadeE.stunUntil) - now(world.state)).toBe(5);
  });

  it('a snapshot taken after it replays to the same hash', () => {
    const world = broken();
    const buf = createSnapshotBuf(world.state);
    snapshot(world.state, buf);
    idle(world, 40);
    const first = hash(world.state);
    restore(world.state, buf);
    idle(world, 40);
    expect(hash(world.state)).toBe(first);
  });

  it('grants no Run Away invulnerability', () => {
    const free = duel(); // fiara is ranged: her free run is a Run Away
    expect(runsAway(free.state, 0)).toBe(true);
    const g = now(free.state);
    step(free, [R, 0]);
    expect(at(free, ArcadeE.invulnUntil)).toBe(g + RUN_INVULN_TICKS);
    expect(at(broken(), ArcadeE.invulnUntil)).toBe(0);
  });

  it.each([false, true])('mashing Run keeps running for the first ticks, a later press stops it (boost %s)', (boost) => {
    const world = broken({ flags: { experimentalRunBoost: boost } });
    // Presses 2, 4, ..., 14 ticks after the start: each is a fresh press.
    for (let age = 1; age < RUN_BREAK_HOLD_TICKS; age++) step(world, [age % 2 === 0 ? R : 0, 0]);
    expect(at(world, ArcadeE.runUntil)).not.toBe(0);
    step(world, [0, 0]);
    expect(ofKind(step(world, [R, 0]), SimEventKind.runEnded)).toMatchObject([{ reason: RunEnd.broken }]);
  });

  it('the observation offers the break to the AI only with the flag', () => {
    expect(createObservationView(duel(), 0).arcade?.runBreak).toBe(true);
    expect(createObservationView(duel({ flags: { experimentalRunStunBreak: false } }), 0).arcade?.runBreak).toBeUndefined();
  });
});

describe('the view\'s runBreakReady against the Run press', () => {
  interface Case {
    readonly block?: (w: SimWorld) => void;
    readonly stunned?: boolean;
    /** Held before the read and with the press. */
    readonly held?: Command;
    readonly flags?: Partial<SimFlags>;
  }
  const flag = (id: number, bits: number) => (w: SimWorld): void => { w.state.flags[id] = (w.state.flags[id] ?? 0) | bits; };
  const until = (f: number, ticks = 100) => (w: SimWorld): void => { w.state.arcade[E(f)] = now(w.state) + ticks; };
  const KO = EntityFlag.dead | EntityFlag.benched;
  const CASES: readonly (readonly [string, boolean, Case])[] = [
    ['stunned with Run ready', true, {}],
    ['the flag is off', false, { flags: { experimentalRunStunBreak: false } }],
    ['not stunned (the press is a plain run)', false, { stunned: false }],
    ['there is no foe', false, { block: flag(1, KO) }],
    ['Run is on cooldown', false, { block: until(ArcadeE.runReadyAt) }],
    ['rooted', false, { block: until(ArcadeE.rootUntil) }],
    ['held by crowd control', false, { block: (w) => applyTimedStatus(w, 0, StatusId.dazed, 1, 30, 0), flags: { withCrowdControl: true } }],
    ['guarding', false, { held: Cmd.guard }],
    ['block-stunned', false, { block: until(ArcadeE.blockUntil) }],
    ['already running', false, { block: until(ArcadeE.runUntil) }],
    ['dead', false, { block: flag(0, KO) }],
    ['in its own attack', false, { block: flag(0, EntityFlag.frozen) }],
    ['recovering from a dash', false, { block: until(ArcadeE.dashUntil, 0) }],
    ['charging', false, { block: until(ArcadeE.chargeUntil) }],
    ['in a support cast', false, { block: until(ArcadeE.supportCastUntil) }],
    ['outside the fight phase', false, { block: (w) => { w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.phase] = 0; } }],
  ];
  it.each(CASES)('%s: %s', (_name, breaks, c) => {
    const world = duel({ flags: c.flags ?? {} });
    const held = c.held ?? 0;
    step(world, [held, 0]);
    if (c.stunned !== false) stun(world);
    c.block?.(world);
    const stunned = at(world, ArcadeE.stunUntil) > now(world.state);
    const before = hash(world.state);
    expect(ready(world)).toBe(breaks);
    expect(hash(world.state)).toBe(before); // a read writes nothing and draws nothing
    const started = ofKind(step(world, [held | R, 0]), SimEventKind.runStarted).length > 0;
    expect(stunned && started).toBe(breaks);
  });

  it('is already true in the hit-stop after a real hit', () => {
    const world = duel({ p2: 'brazgor', foeX: 520 });
    hitP1(world);
    expect(isFrozen(world.state)).toBe(true);
    expect(ready(world)).toBe(true);
  });

  it('is false for a hero that is not stunned, and for no hero', () => {
    const world = duel();
    stun(world);
    expect([ready(world, -1), ready(world, 1), ready(world, 7)]).toEqual([false, false, false]);
  });
});
