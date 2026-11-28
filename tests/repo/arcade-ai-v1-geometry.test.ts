import { describe, expect, it } from 'vitest';
import type { FighterView, ShotView } from '../../src/core/agents/agent';
import { Cmd } from '../../src/core/sim/commands';
import { impactIn, toward } from '../../tools/sim/arcade-ai-v1/arcade-ai';
import { ARCADE_AI_PRESS_MIN_PX, diagonalLine, pressStep } from '../../tools/sim/arcade-ai-v1/arcade';

const box = (x: number, y: number, w = 40, h = 40): FighterView => ({ x, y, w, h }) as FighterView;
const shot = (o: Partial<ShotView>): ShotView => ({ x: 0, y: 0, w: 10, h: 10, vx: 0, vy: 0, ...o });

describe('arcade-ai-v1 pure geometry helpers', () => {
  it('impactIn returns the first tick a moving shot overlaps the box, or max when it never does', () => {
    const self = { x: 100, y: 0, w: 40, h: 40 };
    expect(impactIn(self, shot({ x: 0, y: 10, vx: 10 }), 50)).toBe(10);
    expect(impactIn(self, shot({ x: 105, y: 10 }), 50)).toBe(0);
    expect(impactIn(self, shot({ x: 0, y: 200, vx: 10 }), 50)).toBe(50);
    expect(impactIn(self, shot({ x: 0, y: 10, vx: 1 }), 20)).toBe(20);
  });

  it('toward steps on each axis whose centres are more than half the opponent size apart', () => {
    const me = { x: 0, y: 0, w: 40, h: 40 };
    expect(toward(me, { x: 200, y: 0, w: 40, h: 40 })).toBe(Cmd.right);
    expect(toward(me, { x: -200, y: 200, w: 40, h: 40 })).toBe(Cmd.left | Cmd.down);
    expect(toward(me, { x: 10, y: -10, w: 40, h: 40 })).toBe(0);
  });

  it('diagonalLine gives both bits on a true diagonal and 0 off-axis or off-line', () => {
    expect(diagonalLine(box(0, 0), box(200, 200))).toBe(Cmd.right | Cmd.down);
    expect(diagonalLine(box(200, 200), box(0, 0))).toBe(Cmd.left | Cmd.up);
    expect(diagonalLine(box(0, 0), box(200, 0))).toBe(0);
    expect(diagonalLine(box(0, 0), box(300, 100))).toBe(0);
  });

  it('pressStep closes in along a shared axis, replacing movement, and stops inside the minimum distance', () => {
    expect(pressStep(box(0, 0), box(400, 0), 0)).toBe(Cmd.right);
    expect(pressStep(box(0, 400), box(0, 0), Cmd.left)).toBe(Cmd.up);
    expect(pressStep(box(0, 0), box(ARCADE_AI_PRESS_MIN_PX, 0), Cmd.primary)).toBe(Cmd.primary);
    expect(pressStep(box(0, 0), box(400, 300), Cmd.left)).toBe(Cmd.left);
  });

  it('pressStep keeps a shot that fires along another direction, but replaces the step when it matches', () => {
    expect(pressStep(box(0, 0), box(400, 0), Cmd.primary | Cmd.up)).toBe(Cmd.primary | Cmd.up);
    expect(pressStep(box(0, 0), box(400, 0), Cmd.primary | Cmd.right)).toBe(Cmd.primary | Cmd.right);
    expect(pressStep(box(0, 0), box(400, 0), Cmd.primary)).toBe(Cmd.primary | Cmd.right);
  });
});
