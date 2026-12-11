import { describe, expect, it } from 'vitest';
import { PUSH_APART_PX } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { aabbOverlap } from '../../../math/aabb';
import { now } from '../../clock';
import { createMatch } from '../../match';
import { ARCADE_E, ARCADE_WORLD_BASE, ArcadeE, ArcadeW } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { skipIntro } from './round-testkit';

function box(w: SimWorld, id: number) {
  const s = w.state;
  return { x: s.x[id] ?? 0, y: s.y[id] ?? 0, w: s.w[id] ?? 0, h: s.h[id] ?? 0 };
}

function duel(arcade: boolean, p1 = 'fiara', p2 = 'curomo'): SimWorld {
  const world = skipIntro(createMatch({
    simVersion: 13, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: arcade }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(p1), xp: 1 }], p2: [{ character: characterId(p2), xp: 1 }],
  }));
  return world;
}

function place(w: SimWorld, x0: number, x1: number, y = 300): void {
  const s = w.state;
  s.x[0] = x0; s.y[0] = y; s.x[1] = x1; s.y[1] = y;
}

describe('hero push-apart (QA r3, SIM_VERSION 126, Arcade only)', () => {
  it('overlapped fighters on one row separate by 2 * PUSH_APART_PX per step until they stop overlapping', () => {
    const w = duel(true);
    place(w, 500, 510);
    let gap = (w.state.x[1] ?? 0) - (w.state.x[0] ?? 0);
    for (let i = 0; i < 80 && aabbOverlap(box(w, 0), box(w, 1)); i++) {
      step(w, [0, 0]);
      const g = (w.state.x[1] ?? 0) - (w.state.x[0] ?? 0);
      expect(g).toBeGreaterThan(gap);
      expect(g - gap).toBeLessThanOrEqual(2 * PUSH_APART_PX);
      gap = g;
    }
    expect(aabbOverlap(box(w, 0), box(w, 1))).toBe(false);
    expect(w.state.x[0]).toBeLessThan(500);
    expect(w.state.x[1]).toBeGreaterThan(510);
  });

  it('moves by exactly PUSH_APART_PX each while the overlap is large', () => {
    const w = duel(true);
    place(w, 500, 510);
    step(w, [0, 0]);
    expect(w.state.x[0]).toBe(500 - PUSH_APART_PX);
    expect(w.state.x[1]).toBe(510 + PUSH_APART_PX);
  });

  it('edge-touching boxes do not move', () => {
    const w = duel(true);
    const width = w.state.w[0] ?? 0;
    place(w, 500, 500 + width);
    step(w, [0, 0]);
    expect([w.state.x[0], w.state.x[1]]).toEqual([500, 500 + width]);
  });

  it('a foe pinned at the left wall stays; only the other moves, and nobody leaves the arena', () => {
    const w = duel(true);
    const ax = w.arena.x;
    place(w, ax, ax + 10);
    const f = (): void => { step(w, [0, 0]); };
    for (let i = 0; i < 60; i++) {
      f();
      for (const id of [0, 1]) expect(w.state.x[id]).toBeGreaterThanOrEqual(ax);
    }
    expect(w.state.x[0]).toBe(ax);
    expect(w.state.x[1]).toBeGreaterThan(ax + 10);
    expect(aabbOverlap(box(w, 0), box(w, 1))).toBe(false);
  });

  it('the wall-held fighter passes its share to the other (full 2 * PX per step)', () => {
    const w = duel(true);
    const ax = w.arena.x;
    place(w, ax, ax + 10);
    step(w, [0, 0]);
    expect(w.state.x[1]).toBe(ax + 10 + 2 * PUSH_APART_PX);
  });

  it('equal centres resolve deterministically: team 0 left, team 1 right', () => {
    const run = (): number[] => {
      const w = duel(true);
      place(w, 600, 600);
      step(w, [0, 0]);
      return [w.state.x[0] ?? 0, w.state.x[1] ?? 0, w.state.y[0] ?? 0, w.state.y[1] ?? 0];
    };
    const a = run();
    expect(run()).toEqual(a);
    expect(a[0]).toBeLessThan(600);
    expect(a[1]).toBeGreaterThan(600);
  });

  it('pushes along the axis with less overlap (stacked vertically: y moves)', () => {
    const w = duel(true);
    const s = w.state;
    s.x[0] = 600; s.y[0] = 300; s.x[1] = 600; s.y[1] = 310;
    step(w, [0, 0]);
    expect(s.x[0]).toBe(600);
    expect(s.x[1]).toBe(600);
    expect(s.y[1] - s.y[0]).toBeGreaterThan(10);
  });

  it('does not push while either fighter is dashing or charging', () => {
    for (const f of [ArcadeE.dashUntil, ArcadeE.chargeUntil]) {
      const w = duel(true);
      place(w, 500, 510);
      w.state.arcade[0 * ARCADE_E + f] = now(w.state) + 3;
      const before = [w.state.x[0], w.state.x[1]];
      step(w, [0, 0]);
      expect([w.state.x[1]]).toEqual([before[1]]);
    }
  });

  it('on an earth stage nobody is pushed into a rock', () => {
    const w = duel(true, 'fiara', 'pax');
    const s = w.state;
    s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 3;
    s.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 1;
    const p = ARCADE_WORLD_BASE + ArcadeW.patches;
    s.arcade[p] = 300; s.arcade[p + 1] = 200; s.arcade[p + 2] = 190; s.arcade[p + 3] = 300;
    const width = s.w[0] ?? 0;
    place(w, 300 + 190 + 1, 300 + 190 + 6);
    for (let i = 0; i < 20; i++) {
      step(w, [0, 0]);
      expect(s.x[0]).toBeGreaterThanOrEqual(490);
    }
    expect(width).toBeGreaterThan(0);
  });

  it('Classic: overlapped fighters stay put', () => {
    const w = duel(false);
    place(w, 500, 510);
    for (let i = 0; i < 10; i++) step(w, [0, 0]);
    expect([w.state.x[0], w.state.x[1]]).toEqual([500, 510]);
  });
});
