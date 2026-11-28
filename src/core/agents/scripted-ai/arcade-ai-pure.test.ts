import { describe, expect, it } from 'vitest';
import { Cmd } from '../../sim/commands';
import {
  AI_EASY,
  AI_HARD,
  AI_NORMAL,
  ARCADE_AI_EASY_OPENING_MASK,
  ARCADE_AI_EASY_OPENING_TICKS,
  ARCADE_AI_EASY_READY_DELAY,
  easyOpening,
  easyPaceReady,
} from './arcade-ai-knobs';
import { ARCADE_AI_TRAP_LOOK_PX, stepX, stepY } from './arcade-ai-trap';

describe('easyOpening', () => {
  it('is true for Easy only inside the grace window', () => {
    expect(easyOpening(AI_EASY, 100, 100)).toBe(true);
    expect(easyOpening(AI_EASY, 100 + ARCADE_AI_EASY_OPENING_TICKS - 1, 100)).toBe(true);
    expect(easyOpening(AI_EASY, 100 + ARCADE_AI_EASY_OPENING_TICKS, 100)).toBe(false);
  });
  it('is never true for Normal or Hard, and the -1000 sentinel means no grace', () => {
    expect(easyOpening(AI_NORMAL, 100, 100)).toBe(false);
    expect(easyOpening(AI_HARD, 100, 100)).toBe(false);
    expect(easyOpening(AI_EASY, 0, -1000)).toBe(false);
  });
  it('masks offensive bits but not movement', () => {
    expect(ARCADE_AI_EASY_OPENING_MASK & Cmd.primary).not.toBe(0);
    expect(ARCADE_AI_EASY_OPENING_MASK & Cmd.left).toBe(0);
  });
});

describe('easyPaceReady', () => {
  it('turns true exactly at the delay', () => {
    expect(easyPaceReady(0)).toBe(false);
    expect(easyPaceReady(ARCADE_AI_EASY_READY_DELAY - 1)).toBe(false);
    expect(easyPaceReady(ARCADE_AI_EASY_READY_DELAY)).toBe(true);
    expect(easyPaceReady(ARCADE_AI_EASY_READY_DELAY + 10)).toBe(true);
  });
});

describe('stepX / stepY', () => {
  const L = ARCADE_AI_TRAP_LOOK_PX;
  it('give the signed look step per axis', () => {
    expect(stepX(Cmd.right)).toBe(L);
    expect(stepX(Cmd.left)).toBe(-L);
    expect(stepY(Cmd.down)).toBe(L);
    expect(stepY(Cmd.up)).toBe(-L);
  });
  it('are zero with no bits, opposing bits, or the other axis only', () => {
    expect(stepX(0)).toBe(0);
    expect(stepX((Cmd.left | Cmd.right))).toBe(0);
    expect(stepX(Cmd.up)).toBe(0);
    expect(stepY((Cmd.up | Cmd.down))).toBe(0);
    expect(stepY(Cmd.left)).toBe(0);
  });
});
