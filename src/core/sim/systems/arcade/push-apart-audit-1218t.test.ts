import { describe, expect, it } from 'vitest';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { ARCADE_E, ArcadeE } from '../../state';
import { now } from '../../clock';
import { createMatch } from '../../match';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { skipIntro } from './round-testkit';

// Mutation audit (1218t) of push-apart.ts: the ceil(overlap / 2) cap, the axis tie, the sign tie and the vertical wall.

function duel(): SimWorld {
  return skipIntro(createMatch({
    simVersion: 13, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('fiara'), xp: 1 }], p2: [{ character: characterId('curomo'), xp: 1 }],
  }));
}

describe('push-apart audit', () => {
  it('a 1 px overlap moves each fighter exactly 1 px (ceil(1/2) cap)', () => {
    const w = duel();
    const s = w.state;
    s.x[0] = 500; s.y[0] = 300; s.x[1] = 500 + (s.w[0] ?? 0) - 1; s.y[1] = 300;
    const x1 = s.x[1];
    step(w, [0, 0]);
    expect(s.x[0]).toBe(499);
    expect(s.x[1]).toBe(x1 + 1);
  });
  it('a 3 px overlap moves each 2 px (ceil(3/2) = 2, not 1)', () => {
    const w = duel();
    const s = w.state;
    s.x[0] = 500; s.y[0] = 300; s.x[1] = 500 + (s.w[0] ?? 0) - 3; s.y[1] = 300;
    const x1 = s.x[1];
    step(w, [0, 0]);
    expect(s.x[0]).toBe(498);
    expect(s.x[1]).toBe(x1 + 2);
  });
  it('equal x and y overlaps split on the horizontal axis (tie goes to x)', () => {
    const w = duel();
    const s = w.state;
    const ow = s.w[0] ?? 0;
    const oh = s.h[0] ?? 0;
    s.x[0] = 500; s.y[0] = 300; s.x[1] = 500 + ow - 10; s.y[1] = 300 + oh - 10;
    const y1 = s.y[1];
    step(w, [0, 0]);
    expect(s.y[0]).toBe(300);
    expect(s.y[1]).toBe(y1);
    expect(s.x[0]).toBe(498);
  });
  it('a fighter higher up goes up and the lower goes down (vertical stack, b above a goes the other way)', () => {
    const w = duel();
    const s = w.state;
    s.x[0] = 600; s.y[0] = 310; s.x[1] = 600; s.y[1] = 300;
    step(w, [0, 0]);
    expect(s.y[0]).toBe(312);
    expect(s.y[1]).toBe(298);
  });
  it('a fighter held by the top wall passes its vertical share to the other', () => {
    const w = duel();
    const s = w.state;
    const top = w.arena.y;
    s.x[0] = 600; s.y[0] = top; s.x[1] = 600; s.y[1] = top + 10;
    step(w, [0, 0]);
    expect(s.y[0]).toBe(top);
    expect(s.y[1]).toBe(top + 10 + 4);
  });
  it('a 2 px overlap moves each 1 px (ceil(2/2), not the whole overlap)', () => {
    const w = duel();
    const s = w.state;
    s.x[0] = 500; s.y[0] = 300; s.x[1] = 500 + (s.w[0] ?? 0) - 2; s.y[1] = 300;
    const x1 = s.x[1];
    step(w, [0, 0]);
    expect(s.x[0]).toBe(499);
    expect(s.x[1]).toBe(x1 + 1);
  });
  it('the right-wall fighter with a 1 px step hands its 1 px share to the other', () => {
    const w = duel();
    const s = w.state;
    const right = w.arena.x + w.arena.w - (s.w[1] ?? 0);
    s.x[1] = right; s.y[1] = 300; s.x[0] = right - (s.w[0] ?? 0) + 1; s.y[0] = 300;
    const x0 = s.x[0];
    step(w, [0, 0]);
    expect(s.x[1]).toBe(right);
    expect(s.x[0]).toBe(x0 - 2);
  });
  it('a fighter held by the bottom wall passes its vertical share up to the other', () => {
    const w = duel();
    const s = w.state;
    const bottom = w.arena.y + w.arena.h - (s.h[1] ?? 0);
    s.x[0] = 600; s.y[0] = bottom - 10; s.x[1] = 600; s.y[1] = bottom;
    step(w, [0, 0]);
    expect(s.y[1]).toBe(bottom);
    expect(s.y[0]).toBe(bottom - 10 - 4);
  });
  it('a charging second fighter also stops the push', () => {
    const w = duel();
    const s = w.state;
    s.x[0] = 500; s.y[0] = 300; s.x[1] = 510; s.y[1] = 300;
    s.arcade[1 * ARCADE_E + ArcadeE.chargeUntil] = now(s) + 3;
    step(w, [0, 0]);
    expect(s.x[0]).toBe(500);
  });
});
