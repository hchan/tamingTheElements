import { describe, expect, it } from 'vitest';
import {
  AI_HARD, ARCADE_AI_HARD_EASE_ON, ARCADE_AI_HARD_EASED_FATIGUE_FLOOR_PM, ARCADE_AI_HARD_EASED_KNOBS, ARCADE_AI_HARD_MOVE_OFF,
} from '../../src/core/agents/scripted-ai/arcade-ai-knobs';
import { fatigueFloor, knobsFor } from '../../src/core/agents/scripted-ai/arcade-ai-ease';

// hard-ai-spread-slice-c-1221: candidate A2 is live (measurement 2026-12-21: Hard 1v1 sd 24.3 to 12.4).
describe('Hard AI A2 pin', () => {
  it('ease is on with the A2 row and floor', () => {
    expect(ARCADE_AI_HARD_EASE_ON).toBe(true);
    expect([...ARCADE_AI_HARD_EASED_KNOBS]).toEqual([10, 9, 800, 900, 900, 6, 50, 30]);
    expect(ARCADE_AI_HARD_EASED_FATIGUE_FLOOR_PM).toBe(500);
    expect(ARCADE_AI_HARD_MOVE_OFF).toBe(0);
  });

  it('Hard actually uses them', () => {
    expect([...knobsFor(AI_HARD)]).toEqual([10, 9, 800, 900, 900, 6, 50, 30]);
    expect(fatigueFloor(AI_HARD)).toBe(500);
  });
});
