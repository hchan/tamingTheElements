import { describe, expect, it } from 'vitest';
import { now } from '../../clock';
import { Cmd, type Command } from '../../commands';
import { createMatch } from '../../match';
import { ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeT, ArcadeW, EntityFlag, EntityKind, MAX_ENTITIES, World as W, countIdx } from '../../state';
import type { SimWorld } from '../../world';
import { freeEntity } from '../../alloc';
import { abilitySlot } from '../ability-info';
import { controlledId } from '../movement';
import { Press, recordPresses } from './buffer';
import { CAST_ABORT_ENABLED, CAST_ABORT_SHOT_WINDOW_TICKS, abortShots, abortSwings } from './cast-abort';
import { duel, run, setup } from './terrain-testkit';
import { skipIntro } from './round-testkit';

/** The input slot's edge pass for this tick, which `step` runs ahead of the melee slot that calls the abort. */
const input = (w: SimWorld, p1: Command, p2: Command = 0): void => {
  recordPresses(w.state, [p1, p2]);
};

function live(w: SimWorld, kind: number, team = 0): number[] {
  const s = w.state;
  const out: number[] = [];
  for (let id = 0; id < MAX_ENTITIES; id++) if (s.kind[id] === kind && s.team[id] === team && ((s.flags[id] ?? 0) & EntityFlag.alive) !== 0) out.push(id);
  return out;
}

const swings = (w: SimWorld, team = 0): number => live(w, EntityKind.melee, team).length;
const shots = (w: SimWorld, team = 0): number[] => live(w, EntityKind.projectile, team);

function windup(): SimWorld {
  const w = skipIntro(duel('curomo'));
  w.state.x[1] = 1500; // out of reach: the swing cannot hit
  run(w, 1, [Cmd.primary, 0]);
  return w;
}

describe('cast abort (dark)', () => {
  it('ships disabled', () => {
    expect(CAST_ABORT_ENABLED).toBe(false);
  });

  it('flag on: Guard cancels an unhit wind-up and the caster is free', () => {
    const w = windup();
    expect(swings(w)).toBe(1);
    expect((w.state.flags[0] ?? 0) & EntityFlag.frozen).not.toBe(0);
    input(w, Cmd.guard);
    expect(abortSwings(w, 0, Cmd.guard, true)).toBe(1);
    expect(swings(w)).toBe(0);
    expect((w.state.flags[0] ?? 0) & EntityFlag.frozen).toBe(0);
    const x = w.state.x[0] ?? 0;
    run(w, 5, [Cmd.right, 0]);
    expect(w.state.x[0]).toBeGreaterThan(x);
  });

  it('flag on: no Guard, or a swing that already hit, is left alone', () => {
    const w = windup();
    input(w, Cmd.right);
    expect(abortSwings(w, 0, Cmd.right, true)).toBe(0);
    const s = w.state;
    for (let id = 0; id < MAX_ENTITIES; id++) if (s.kind[id] === EntityKind.melee) s.hitMask[id] = 1;
    input(w, Cmd.guard);
    expect(abortSwings(w, 0, Cmd.guard, true)).toBe(0);
    expect(swings(w)).toBe(1);
  });

  it('flag off (default): Guard leaves the swing and the caster stays frozen', () => {
    const w = windup();
    input(w, Cmd.guard);
    expect(abortSwings(w, 0, Cmd.guard)).toBe(0);
    run(w, 1, [Cmd.guard, 0]);
    expect(swings(w)).toBe(1);
    expect((w.state.flags[0] ?? 0) & EntityFlag.frozen).not.toBe(0);
  });
});

function count(w: SimWorld, id: number): number {
  const s = w.state;
  return s.abil[countIdx(0, abilitySlot(s, 0, s.defId[id] ?? 0))] ?? 0;
}

function fired(): SimWorld {
  const w = skipIntro(duel('sindarosa'));
  w.state.x[1] = 1500;
  run(w, 1, [Cmd.primary, 0]);
  return w;
}

describe('cast abort for shots (dark)', () => {
  it('window is a named positive constant', () => {
    expect(CAST_ABORT_SHOT_WINDOW_TICKS).toBeGreaterThan(0);
  });

  it('flag on: Guard inside the window removes the shot and releases its count', () => {
    const w = fired();
    const [id] = shots(w);
    expect(id).toBeDefined();
    const before = count(w, id ?? 0);
    expect(before).toBeGreaterThan(0);
    input(w, Cmd.guard);
    expect(abortShots(w, 0, Cmd.guard, true)).toBe(1);
    expect(shots(w)).toHaveLength(0);
    expect(count(w, id ?? 0)).toBe(before - 1);
  });

  it('flag on: kept after the window, on a non-Guard press, and for the other team', () => {
    const w = fired();
    input(w, Cmd.right, Cmd.guard);
    expect(abortShots(w, 0, Cmd.right, true)).toBe(0);
    expect(abortShots(w, 1, Cmd.guard, true)).toBe(0);
    run(w, CAST_ABORT_SHOT_WINDOW_TICKS + 1, [0, 0]);
    expect(shots(w)).toHaveLength(1);
    input(w, Cmd.guard);
    expect(abortShots(w, 0, Cmd.guard, true)).toBe(0);
    expect(shots(w)).toHaveLength(1);
  });

  it('flag on: a shot that already hit is gone, so nothing is aborted', () => {
    const w = fired();
    for (const id of shots(w)) freeEntity(w.state, id);
    input(w, Cmd.guard);
    expect(abortShots(w, 0, Cmd.guard, true)).toBe(0);
  });

  it('flag off (default): Guard leaves the shot', () => {
    const w = fired();
    input(w, Cmd.guard);
    expect(abortShots(w, 0, Cmd.guard)).toBe(0);
    run(w, 1, [Cmd.guard, 0]);
    expect(shots(w)).toHaveLength(1);
  });
});

const CASES = [
  { name: 'swing', hero: 'curomo', abort: abortSwings, left: (w: SimWorld, team = 0): number => swings(w, team) },
  { name: 'shot', hero: 'sindarosa', abort: abortShots, left: (w: SimWorld, team = 0): number => shots(w, team).length },
] as const;

describe.each(CASES)('cast abort needs a fresh Guard press: $name', ({ hero, abort, left }) => {
  function cast(idle = 0): SimWorld {
    const w = skipIntro(duel(hero));
    w.state.x[1] = 1500;
    run(w, idle);
    run(w, 1, [Cmd.primary, 0]);
    expect(left(w)).toBe(1);
    return w;
  }

  it('holding Guard on the cast tick casts nothing at all (canAct)', () => {
    const w = skipIntro(duel(hero));
    run(w, 1, [Cmd.guard | Cmd.primary, 0]);
    expect(left(w)).toBe(0);
  });

  it('flag on: Guard held since before the cast cancels nothing, and release then press is fresh', () => {
    const w = cast(3);
    // A state edit outside `step` (no cast can start under a held Guard): the press edge is one tick older than the cast.
    const b = ARCADE_TEAM_BASE;
    w.state.arcade[b + ArcadeT.prevCmd] = Cmd.guard;
    w.state.arcade[b + ArcadeT.pressTick + Press.guard] = now(w.state) - 1;
    input(w, Cmd.guard);
    expect(abort(w, 0, Cmd.guard, true)).toBe(0);
    expect(left(w)).toBe(1);
    run(w, 1, [0, 0]);
    input(w, Cmd.guard);
    expect(abort(w, 0, Cmd.guard, true)).toBe(1);
    expect(left(w)).toBe(0);
  });

  it('flag on: a Guard still held on the tick after its press is not fresh', () => {
    const w = cast();
    run(w, 1, [Cmd.guard, 0]); // the press tick (the flag is off inside `step`)
    input(w, Cmd.guard);
    expect(abort(w, 0, Cmd.guard, true)).toBe(0);
    expect(left(w)).toBe(1);
  });

  it('flag on: a press during hit-stop is still fresh on the first unfrozen tick', () => {
    const w = cast();
    w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.freezeUntil] = (w.state.world[W.tick] ?? 0) + 3;
    const game = now(w.state);
    run(w, 3, [Cmd.guard, 0]);
    expect(now(w.state)).toBe(game);
    input(w, Cmd.guard);
    expect(abort(w, 0, Cmd.guard, true)).toBe(1);
  });

  it('flag on, 2v2: each team needs its own fresh press', () => {
    const w = skipIntro(createMatch(setup([hero, 'sindarosa'], [hero, 'sindarosa'])));
    const s = w.state;
    const one = controlledId(w, 0);
    const two = controlledId(w, 1);
    s.x[one] = 300; s.y[one] = 100; s.dir[one] = 0;
    s.x[two] = 1500; s.y[two] = 500; s.dir[two] = 4;
    run(w, 1, [Cmd.primary, Cmd.primary]);
    expect([left(w, 0), left(w, 1)]).toEqual([1, 1]);
    run(w, 1, [0, Cmd.guard]); // team 1 starts holding a tick before team 0 presses
    input(w, Cmd.guard, Cmd.guard);
    expect(abort(w, 1, Cmd.guard, true)).toBe(0);
    expect(abort(w, 0, Cmd.guard, true)).toBe(1);
    expect([left(w, 0), left(w, 1)]).toEqual([0, 1]);
    run(w, 1, [0, 0]);
    input(w, 0, Cmd.guard);
    expect(abort(w, 1, Cmd.guard, true)).toBe(1);
    expect(left(w, 1)).toBe(0);
  });
});
