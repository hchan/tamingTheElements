import { describe, expect, it } from 'vitest';
import { Cmd } from '../../sim/commands';
import type { ArcadeView } from '../agent';
import { AI_EASY, AI_HARD, AI_NORMAL, ARCADE_AI_EASY_TRAP_BLIND } from './arcade-ai';
import { ARCADE_AI_WALL_HOLD_MELEE_STALE_TICKS } from './arcade-ai-knobs';
import { FRESH, type Memory } from './arcade-memory';
import { hazard, wallHoldStep } from './arcade-movement';
import { ARCADE_AI_STALE_TICKS } from './arcade-steer';
import { fighter, view } from './arcade-test-kit';

const mem = (): Memory => [...FRESH] as Memory;

describe('wallHoldStep', () => {
  const opp = fighter(10, 300); // pinned at the left wall
  const melee = { chargeIn: 0 }; // chargeIn -1 means ranged
  const at = (level: 0 | 1 | 2, cmd: number, a: object = melee, tick = 0, x = 120) => {
    const v = view(a, tick, fighter(x, 300), opp);
    return wallHoldStep(level, mem(), v, v.arcade as ArcadeView, cmd);
  };

  it('stops a Hard melee hero walking into a wall-pinned foe, keeping the attack', () => {
    expect(at(AI_HARD, Cmd.left | Cmd.primary)).toBe(Cmd.primary);
  });

  it('is Hard only', () => {
    expect(at(AI_NORMAL, Cmd.left)).toBe(Cmd.left);
    expect(at(AI_EASY, Cmd.left)).toBe(Cmd.left);
  });

  it('leaves stunned heroes and dash, guard, super, charge and trap commands alone', () => {
    expect(at(AI_HARD, Cmd.left, { ...melee, selfStun: 5 })).toBe(Cmd.left);
    expect(at(AI_HARD, Cmd.left, { ...melee, superActive: true })).toBe(Cmd.left);
    for (const bit of [Cmd.dash, Cmd.guard, Cmd.super, Cmd.charge, Cmd.trap]) expect(at(AI_HARD, bit | Cmd.left)).toBe(bit | Cmd.left);
  });

  it('is off outside the fight', () => {
    expect(at(AI_HARD, Cmd.left, { ...melee, phase: 0 })).toBe(Cmd.left);
  });

  it('ends a melee hold at the melee stale limit, and a ranged hold at the 8 s one', () => {
    expect(at(AI_HARD, Cmd.left, melee, ARCADE_AI_WALL_HOLD_MELEE_STALE_TICKS - 1)).toBe(0);
    expect(at(AI_HARD, Cmd.left, melee, ARCADE_AI_WALL_HOLD_MELEE_STALE_TICKS)).toBe(Cmd.left);
    // Ranged: gap 100 is inside the ranged hold, so the hero backs off until the stale limit.
    expect(at(AI_HARD, Cmd.left, { chargeIn: -1 }, ARCADE_AI_STALE_TICKS - 1, 190)).toBe(Cmd.right);
    expect(at(AI_HARD, Cmd.left, { chargeIn: -1 }, ARCADE_AI_STALE_TICKS, 190)).toBe(Cmd.left);
  });
});

describe('hazard', () => {
  const lane = { kind: 1, x: 400, y: 200, w: 96, h: 440, dir: 0, strikeIn: 30 };
  const run = (level: 0 | 1 | 2, cmd: number, a: object = {}, tick = 0, x = 420) => {
    const v = view({ hazard: lane, ...a }, tick, fighter(x, 300), fighter(1200, 300));
    return hazard(level, mem(), v, v.arcade as ArcadeView, cmd);
  };

  it('walks out of a warned box by the shortest way, attacks riding along', () => {
    expect(run(AI_HARD, Cmd.left | Cmd.primary)).toBe(Cmd.right | Cmd.primary);
  });

  it('does not walk back into the box from outside', () => {
    expect(run(AI_HARD, Cmd.right, {}, 0, 310)).toBe(0);
    expect(run(AI_HARD, Cmd.right | Cmd.up, {}, 0, 310)).toBe(Cmd.up);
  });

  it('waits out the level reaction time', () => {
    // Hard reacts after 4 ticks of warning (HAZARD_WARN_TICKS 50): strikeIn 46 is tick 4, 47 is tick 3.
    expect(run(AI_HARD, Cmd.left, { hazard: { ...lane, strikeIn: 46 } })).toBe(Cmd.right);
    expect(run(AI_HARD, Cmd.left, { hazard: { ...lane, strikeIn: 47 } })).toBe(Cmd.left);
  });

  it('does nothing when the hazard is active, absent, or the hero is stunned or rooted', () => {
    expect(run(AI_HARD, Cmd.left, { hazard: { ...lane, strikeIn: 0 } })).toBe(Cmd.left);
    expect(run(AI_HARD, Cmd.left, { hazard: undefined })).toBe(Cmd.left);
    expect(run(AI_HARD, Cmd.left, { selfStun: 3 })).toBe(Cmd.left);
    expect(run(AI_HARD, Cmd.left, { selfRooted: 3 })).toBe(Cmd.left);
  });

  it('leaves guard, dash and run commands alone', () => {
    for (const bit of [Cmd.guard, Cmd.dash, Cmd.run]) expect(run(AI_HARD, bit | Cmd.left)).toBe(bit | Cmd.left);
  });

  it('is blind in the second half of every 256 ticks for Easy only', () => {
    expect(run(AI_EASY, Cmd.left, {}, ARCADE_AI_EASY_TRAP_BLIND)).toBe(Cmd.left);
    expect(run(AI_EASY, Cmd.left, {}, ARCADE_AI_EASY_TRAP_BLIND - 1)).toBe(Cmd.right);
    expect(run(AI_HARD, Cmd.left, {}, ARCADE_AI_EASY_TRAP_BLIND)).toBe(Cmd.right);
  });
});
