import { describe, expect, it, vi } from 'vitest';
import { Cmd } from '../../src/core/sim/commands';
import { AI_EASY, AI_HARD, AI_NORMAL, ARCADE_AI_SUPER_JUMP_LANE_PX, ARCADE_AI_SUPER_JUMP_ON, ARCADE_AI_SUPER_JUMP_PERIOD_TICKS, ARCADE_AI_SUPER_JUMP_WINDOW_TICKS, type ArcadeAiLevel } from '../../src/core/agents/scripted-ai/arcade-ai-knobs';
import { fighter, view } from '../../src/core/agents/scripted-ai/arcade-test-kit';
import { superJump } from '../../src/core/agents/scripted-ai/arcade-super-jump';

const flags = vi.hoisted(() => ({ ai: false, sim: false }));
vi.mock('../../src/core/agents/scripted-ai/arcade-ai-knobs', async (orig) => {
  const m = await orig<typeof import('../../src/core/agents/scripted-ai/arcade-ai-knobs')>();
  return new Proxy(m, { get: (t, k) => (k === 'ARCADE_AI_SUPER_JUMP_ON' ? flags.ai : (Reflect.get(t, k) as unknown)) });
});
vi.mock('../../src/core/data/arcade', async (orig) => {
  const m = await orig<typeof import('../../src/core/data/arcade')>();
  return new Proxy(m, { get: (t, k) => (k === 'SUPER_JUMP_ENABLED' ? flags.sim : (Reflect.get(t, k) as unknown)) });
});

const LEAP = Cmd.dash | Cmd.up | Cmd.down | Cmd.right;
/** Foe 400 px right (leap range) and `dy` px lower, at tick `tick`. */
function call(tick: number, level: ArcadeAiLevel = AI_HARD, dy = 0): number {
  const v = view({}, tick, fighter(200, 300), fighter(600, 300 + dy));
  const a = v.arcade;
  if (a === undefined) throw new Error('no arcade view');
  return superJump(level, v, a, 0);
}

describe('super jump AI, gentler trigger (super-jump-ai-gentler-dark)', () => {
  it('flags off: never leaps, in the window or not', () => {
    flags.ai = false; flags.sim = false;
    expect(call(0)).toBe(0);
    flags.ai = true; flags.sim = false;
    expect(call(0)).toBe(0);
    flags.ai = false; flags.sim = true;
    expect(call(0)).toBe(0);
  });

  it('is dark by default', () => {
    flags.ai = false;
    expect(ARCADE_AI_SUPER_JUMP_ON).toBe(false);
  });

  it('flags on: leaps for Hard, inside the tick window, within the tight lane', () => {
    flags.ai = true; flags.sim = true;
    expect(call(0)).toBe(LEAP);
    expect(call(ARCADE_AI_SUPER_JUMP_WINDOW_TICKS - 1)).toBe(LEAP);
    expect(call(ARCADE_AI_SUPER_JUMP_PERIOD_TICKS * 7 + 3)).toBe(LEAP);
    expect(call(0, AI_HARD, ARCADE_AI_SUPER_JUMP_LANE_PX)).toBe(LEAP);
  });

  it('flags on: skips Normal and Easy, outside the window, and a lane wider than the tight one', () => {
    flags.ai = true; flags.sim = true;
    expect(call(0, AI_NORMAL)).toBe(0);
    expect(call(0, AI_EASY)).toBe(0);
    expect(call(ARCADE_AI_SUPER_JUMP_WINDOW_TICKS)).toBe(0);
    expect(call(ARCADE_AI_SUPER_JUMP_PERIOD_TICKS - 1)).toBe(0);
    expect(call(0, AI_HARD, ARCADE_AI_SUPER_JUMP_LANE_PX + 20)).toBe(0);
  });
});
