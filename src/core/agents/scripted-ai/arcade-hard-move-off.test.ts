import { describe, expect, it } from 'vitest';
import { Cmd } from '../../sim/commands';
import { RoundPhase } from '../../data/arcade';
import type { ArcadeView } from '../agent';
import { ArcadeTactics } from './arcade';
import { ZONER } from './arcade-ai';
import {
  AI_HARD, ARCADE_AI_HARD_MOVE_OFF, HARD_MOVE_BACK_OFF, HARD_MOVE_FOOTSIES, HARD_MOVE_STEP_APART, HARD_MOVE_WALL_HOLD_STEP,
} from './arcade-ai-knobs';
import { FRESH, type Memory } from './arcade-memory';
import { footsies, wallHoldStep } from './arcade-movement';
import { fighter, view } from './arcade-test-kit';

const MOVE = Cmd.left | Cmd.right | Cmd.up | Cmd.down;
const tactics = (off: number | undefined): ArcadeTactics =>
  new ArcadeTactics(AI_HARD, ZONER, false, ['none', 'none'], false, false, false, false, off);
const mem = (): Memory => [...FRESH] as Memory;

describe('Hard AI move-off bitmask (hard-ai-spread slice A, dark)', () => {
  it('is 0 by default and the bits are distinct', () => {
    expect(ARCADE_AI_HARD_MOVE_OFF).toBe(0);
    expect([HARD_MOVE_FOOTSIES, HARD_MOVE_WALL_HOLD_STEP, HARD_MOVE_STEP_APART, HARD_MOVE_BACK_OFF]).toEqual([1, 2, 4, 8]);
  });

  it('footsies bit: a ranged Hard hero stops closing in on a far foe', () => {
    const v = view({ chargeIn: -1 }, 1, fighter(100, 300), fighter(800, 300));
    const a = v.arcade as ArcadeView;
    expect(footsies(AI_HARD, mem(), v, a, 0)).toBe(Cmd.right);
    expect(footsies(AI_HARD, mem(), v, a, 0, 0)).toBe(Cmd.right);
    expect(footsies(AI_HARD, mem(), v, a, 0, HARD_MOVE_FOOTSIES)).toBe(0);
    expect(footsies(AI_HARD, mem(), v, a, 0, HARD_MOVE_BACK_OFF)).toBe(Cmd.right);
  });

  it('wallHoldStep bit: a melee Hard hero walks into a wall-pinned foe', () => {
    const v = view({ chargeIn: 0, phase: RoundPhase.fight }, 0, fighter(120, 300), fighter(10, 300));
    const a = v.arcade as ArcadeView;
    expect(wallHoldStep(AI_HARD, mem(), v, a, Cmd.left)).toBe(0);
    expect(wallHoldStep(AI_HARD, mem(), v, a, Cmd.left, HARD_MOVE_WALL_HOLD_STEP)).toBe(Cmd.left);
    expect(wallHoldStep(AI_HARD, mem(), v, a, Cmd.left, HARD_MOVE_FOOTSIES)).toBe(0);
  });

  it('stepApart bit: overlapped boxes no longer step apart', () => {
    const run = (off: number | undefined): number =>
      tactics(off).apply(view({ chargeIn: 0 }, 5, fighter(400, 300), fighter(410, 300)), 0);
    expect(run(undefined) & MOVE).not.toBe(0);
    expect(run(0)).toBe(run(undefined));
    // The other movement rules (footsies, wall hold) also steer here: isolate the stepApart bit against them off.
    const others = HARD_MOVE_FOOTSIES | HARD_MOVE_WALL_HOLD_STEP;
    expect(run(others) & MOVE).not.toBe(run(others | HARD_MOVE_STEP_APART) & MOVE);
  });

  it('back-off bit (a tag-team hero, so zoning is off): a ranged Hard hero stops backing off from a close foe', () => {
    const run = (off: number | undefined): number =>
      tactics(off).apply(view({ chargeIn: -1, partnerPm: 1000 }, 5, fighter(400, 300), fighter(560, 300)), 0);
    expect(run(undefined) & MOVE).toBe(Cmd.left);
    expect(run(0)).toBe(run(undefined));
    expect(run(HARD_MOVE_BACK_OFF) & MOVE).toBe(0);
  });
});
