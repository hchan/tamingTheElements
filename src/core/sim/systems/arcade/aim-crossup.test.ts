import { describe, expect, it } from 'vitest';
import { DIR8_X, dir8FromSigns } from '../../../math/dir8';
import { now } from '../../clock';
import { Cmd } from '../../commands';
import { ArcadeE } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { castDir, dirToward } from './aim';
import { duel, E, G } from './guard-testkit';

/**
 * Probe (idea facing-crossup-sim-probe): records TODAY's Arcade aim when the foe crosses over while the hero cannot
 * re-aim (stun, guard, dash, charge: movement.ts only writes the aim in the can-act branch), at dx = 0 and where
 * |dx| * 2 <= |dy|. Every test passes with the current behaviour; a case that ends with the hero facing away from
 * the foe is a real turn-away bug, noted in its title. No behaviour change.
 */
const EAST = 0;
const WEST = 4;
const NORTH = 2;
const SOUTH = 6;
const HERO_X = 300; // hero (id 0) x in the duel; the foe starts east of it at x = 900
const dxSign = (w: SimWorld): number => Math.sign((w.state.x[1] ?? 0) + (w.state.w[1] ?? 0) / 2 - (w.state.x[0] ?? 0) - (w.state.w[0] ?? 0) / 2);
/** True when the hero's cast aim points to the side opposite the foe on the x axis. */
const facesAway = (w: SimWorld): boolean => Math.sign(DIR8_X[castDir(w.state, 0)] ?? 0) === -dxSign(w);

/** A duel after one idle tick: the hero (id 0) has auto-faced the foe east. */
function aimed(): SimWorld {
  const w = duel();
  step(w, [0, 0]);
  expect(castDir(w.state, 0)).toBe(EAST);
  return w;
}

/** Moves the foe (id 1) to the far west of the hero, as if it crossed over. */
function crossOver(w: SimWorld): void {
  w.state.x[1] = HERO_X - 200;
  expect(dxSign(w)).toBe(-1);
}

describe('aim after a foe cross-up (current behaviour)', () => {
  it('re-aims at once when free: the foe crossing over turns the hero west', () => {
    const w = aimed();
    crossOver(w);
    step(w, [0, 0]);
    expect([castDir(w.state, 0), facesAway(w)]).toEqual([WEST, false]);
  });

  it('keeps a stale aim while stunned after a cross-up (turn-away bug: faces east, foe is west)', () => {
    const w = aimed();
    w.state.arcade[E(0, ArcadeE.stunUntil)] = now(w.state) + 30;
    crossOver(w);
    for (let i = 0; i < 10; i++) step(w, [0, 0]);
    expect([castDir(w.state, 0), dirToward(w.state, 0, 1), facesAway(w)]).toEqual([EAST, WEST, true]);
  });

  it('keeps a stale aim while guarding after a cross-up (turn-away bug: faces east, foe is west)', () => {
    const w = aimed();
    crossOver(w);
    for (let i = 0; i < 10; i++) step(w, [G, 0]);
    expect([castDir(w.state, 0), dirToward(w.state, 0, 1), facesAway(w)]).toEqual([EAST, WEST, true]);
  });

  it('keeps a stale aim through a dash after a cross-up (turn-away bug while the dash runs)', () => {
    const w = aimed();
    step(w, [Cmd.dash | Cmd.right, 0]);
    crossOver(w);
    step(w, [0, 0]);
    expect((w.state.arcade[E(0, ArcadeE.dashUntil)] ?? 0) > now(w.state)).toBe(true);
    expect([castDir(w.state, 0), facesAway(w)]).toEqual([EAST, true]);
  });

  it('keeps a stale aim through a charge after a cross-up (turn-away bug while the charge runs)', () => {
    const w = aimed();
    w.state.arcade[E(0, ArcadeE.chargeUntil)] = now(w.state) + 20;
    crossOver(w);
    step(w, [0, 0]);
    expect([castDir(w.state, 0), facesAway(w)]).toEqual([EAST, true]);
  });

  it('re-aims on the first free tick after the stun ends (the stale aim is temporary)', () => {
    const w = aimed();
    w.state.arcade[E(0, ArcadeE.stunUntil)] = now(w.state) + 5;
    crossOver(w);
    for (let i = 0; i < 12; i++) step(w, [0, 0]);
    expect([castDir(w.state, 0), facesAway(w)]).toEqual([WEST, false]);
  });
});

describe('aim at dx = 0 and on steep offsets (current behaviour)', () => {
  it('aims straight up or down at dx = 0 (dirToward is a cardinal, no turn-away)', () => {
    const w = aimed();
    w.state.x[1] = w.state.x[0] ?? 0;
    w.state.y[1] = (w.state.y[0] ?? 0) - 300;
    step(w, [0, 0]);
    expect(castDir(w.state, 0)).toBe(NORTH);
    w.state.y[1] = (w.state.y[0] ?? 0) + 300;
    step(w, [0, 0]);
    expect(castDir(w.state, 0)).toBe(SOUTH);
  });

  it('stores aim 0 at dx = 0 and dy = 0 (dir8FromSigns -1) so castDir falls back to the reel dir, no turn-away', () => {
    const w = aimed();
    w.state.x[1] = w.state.x[0] ?? 0;
    w.state.y[1] = w.state.y[0] ?? 0;
    expect(dirToward(w.state, 0, 1)).toBe(dir8FromSigns(0, 0));
    expect(dirToward(w.state, 0, 1)).toBe(-1);
    step(w, [0, 0]);
    expect([w.state.arcade[E(0, ArcadeE.aim)], castDir(w.state, 0)]).toEqual([0, w.state.dir[0]]);
    expect(w.state.dir[0]).toBe(EAST);
  });

  it('aims vertically when |dx| * 2 <= |dy| even though the foe is west (cardinal up, DIR8_X 0, no turn-away)', () => {
    const w = aimed();
    w.state.x[1] = (w.state.x[0] ?? 0) - 100;
    w.state.y[1] = (w.state.y[0] ?? 0) - 200; // |dx| * 2 === |dy| (equal sizes): the boundary is vertical
    expect(dirToward(w.state, 0, 1)).toBe(NORTH);
    step(w, [0, 0]);
    expect([castDir(w.state, 0), facesAway(w)]).toEqual([NORTH, false]);
  });

  it('aims diagonally just past the |dx| * 2 <= |dy| boundary (up-left, towards the foe)', () => {
    const w = aimed();
    w.state.x[1] = (w.state.x[0] ?? 0) - 101;
    w.state.y[1] = (w.state.y[0] ?? 0) - 200;
    step(w, [0, 0]);
    expect([castDir(w.state, 0), facesAway(w)]).toEqual([3, false]);
  });

  it('keeps an east aim while stunned when the foe crosses to a steep west-up offset (turn-away bug: should be north)', () => {
    const w = aimed();
    w.state.arcade[E(0, ArcadeE.stunUntil)] = now(w.state) + 30;
    w.state.x[1] = (w.state.x[0] ?? 0) - 50;
    w.state.y[1] = (w.state.y[0] ?? 0) - 400;
    step(w, [0, 0]);
    expect([castDir(w.state, 0), dirToward(w.state, 0, 1), facesAway(w)]).toEqual([EAST, NORTH, true]);
  });
});
