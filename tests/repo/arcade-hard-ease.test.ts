import { describe, expect, it, vi } from 'vitest';
import {
  AI_EASY, AI_HARD, AI_NORMAL, ARCADE_AI_FATIGUE_FLOOR_PM, ARCADE_AI_HARD_EASE_ON, ARCADE_AI_HARD_EASED_FATIGUE_FLOOR_PM,
  ARCADE_AI_HARD_EASED_KNOBS, ARCADE_AI_KNOBS,
} from '../../src/core/agents/scripted-ai/arcade-ai-knobs';
import { easedFatigueScale, fatigueFloor, knobsFor } from '../../src/core/agents/scripted-ai/arcade-ai-ease';

const flags = vi.hoisted(() => ({ on: false }));
vi.mock('../../src/core/agents/scripted-ai/arcade-ai-knobs', async (orig) => {
  const m = await orig<typeof import('../../src/core/agents/scripted-ai/arcade-ai-knobs')>();
  return new Proxy(m, { get: (t, k) => (k === 'ARCADE_AI_HARD_EASE_ON' ? flags.on : (Reflect.get(t, k) as unknown)) });
});

describe('Hard ease flag (hard-ai-ease-flag-slice, dark)', () => {
  it('is dark by default', () => {
    flags.on = false;
    expect(ARCADE_AI_HARD_EASE_ON).toBe(false);
  });

  it('flag off: exactly today\'s row and floor', () => {
    flags.on = false;
    expect(knobsFor(AI_HARD)).toEqual([4, 3, 1100, 1100, 1100, 6, 50, 900]);
    expect(fatigueFloor(AI_HARD)).toBe(400);
    expect([0, 1, 3, 5, 20].map((n) => easedFatigueScale(AI_HARD, n))).toEqual([1000, 880, 640, 400, 400]);
  });

  it('flag on: Hard gets the eased row and floor, softer than today', () => {
    flags.on = true;
    expect(knobsFor(AI_HARD)).toBe(ARCADE_AI_HARD_EASED_KNOBS);
    expect(fatigueFloor(AI_HARD)).toBe(ARCADE_AI_HARD_EASED_FATIGUE_FLOOR_PM);
    expect(knobsFor(AI_HARD)[7]).toBeLessThan(ARCADE_AI_KNOBS[AI_HARD][7]);
    expect(fatigueFloor(AI_HARD)).toBeLessThan(ARCADE_AI_FATIGUE_FLOOR_PM[AI_HARD]);
    expect(easedFatigueScale(AI_HARD, 20)).toBe(250);
  });

  it('Easy and Normal never change', () => {
    for (const on of [false, true]) {
      flags.on = on;
      for (const l of [AI_EASY, AI_NORMAL] as const) {
        expect(knobsFor(l)).toBe(ARCADE_AI_KNOBS[l]);
        expect(fatigueFloor(l)).toBe(ARCADE_AI_FATIGUE_FLOOR_PM[l]);
      }
    }
  });
});
