import { describe, expect, it } from 'vitest';
import { Cmd } from '../../commands';
import { EntityFlag, EntityKind, MAX_ENTITIES, countIdx } from '../../state';
import type { SimWorld } from '../../world';
import { freeEntity } from '../../alloc';
import { abilitySlot } from '../ability-info';
import { CAST_ABORT_ENABLED, CAST_ABORT_SHOT_WINDOW_TICKS, abortShots, abortSwings } from './cast-abort';
import { duel, run } from './terrain-testkit';
import { skipIntro } from './round-testkit';

function swings(w: SimWorld): number {
  const s = w.state;
  let n = 0;
  for (let id = 0; id < MAX_ENTITIES; id++) if (s.kind[id] === EntityKind.melee && ((s.flags[id] ?? 0) & EntityFlag.alive) !== 0) n++;
  return n;
}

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
    expect(abortSwings(w, 0, Cmd.guard, true)).toBe(1);
    expect(swings(w)).toBe(0);
    expect((w.state.flags[0] ?? 0) & EntityFlag.frozen).toBe(0);
    const x = w.state.x[0] ?? 0;
    run(w, 5, [Cmd.right, 0]);
    expect(w.state.x[0]).toBeGreaterThan(x);
  });

  it('flag on: no Guard, or a swing that already hit, is left alone', () => {
    const w = windup();
    expect(abortSwings(w, 0, Cmd.right, true)).toBe(0);
    const s = w.state;
    for (let id = 0; id < MAX_ENTITIES; id++) if (s.kind[id] === EntityKind.melee) s.hitMask[id] = 1;
    expect(abortSwings(w, 0, Cmd.guard, true)).toBe(0);
    expect(swings(w)).toBe(1);
  });

  it('flag off (default): Guard leaves the swing and the caster stays frozen', () => {
    const w = windup();
    expect(abortSwings(w, 0, Cmd.guard)).toBe(0);
    run(w, 1, [Cmd.guard, 0]);
    expect(swings(w)).toBe(1);
    expect((w.state.flags[0] ?? 0) & EntityFlag.frozen).not.toBe(0);
  });
});

function shots(w: SimWorld): number[] {
  const s = w.state;
  const out: number[] = [];
  for (let id = 0; id < MAX_ENTITIES; id++) if (s.kind[id] === EntityKind.projectile && ((s.flags[id] ?? 0) & EntityFlag.alive) !== 0) out.push(id);
  return out;
}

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
    expect(abortShots(w, 0, Cmd.guard, true)).toBe(1);
    expect(shots(w)).toHaveLength(0);
    expect(count(w, id ?? 0)).toBe(before - 1);
  });

  it('flag on: kept after the window, on a non-Guard press, and for the other team', () => {
    const w = fired();
    expect(abortShots(w, 0, Cmd.right, true)).toBe(0);
    expect(abortShots(w, 1, Cmd.guard, true)).toBe(0);
    run(w, CAST_ABORT_SHOT_WINDOW_TICKS + 1, [0, 0]);
    expect(shots(w)).toHaveLength(1);
    expect(abortShots(w, 0, Cmd.guard, true)).toBe(0);
    expect(shots(w)).toHaveLength(1);
  });

  it('flag on: a shot that already hit is gone, so nothing is aborted', () => {
    const w = fired();
    for (const id of shots(w)) freeEntity(w.state, id);
    expect(abortShots(w, 0, Cmd.guard, true)).toBe(0);
  });

  it('flag off (default): Guard leaves the shot', () => {
    const w = fired();
    expect(abortShots(w, 0, Cmd.guard)).toBe(0);
    run(w, 1, [Cmd.guard, 0]);
    expect(shots(w)).toHaveLength(1);
  });
});
