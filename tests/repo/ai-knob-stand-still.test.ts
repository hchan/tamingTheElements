import { describe, expect, it } from 'vitest';
import { aiKnobOverrideLabel, standStillOverride } from '../../tools/sim/ai-knob-override';

// TTE_AI_KNOBS names for the four rules against standing still (idea computer-opponent-stands-still-1227).
const ALL = 'buffWalk,wallReach,snagRoom,rockRoom';

describe('TTE_AI_KNOBS and the rules against standing still', () => {
  it('parses the names', () => {
    expect(standStillOverride(undefined)).toEqual({});
    expect(standStillOverride('hyperChain, wallReach')).toEqual({ wallReach: true });
    expect(standStillOverride(ALL)).toEqual({ buffWalk: true, wallReach: true, snagRoom: true, rockRoom: true });
    expect(aiKnobOverrideLabel(ALL)).toBe(ALL);
  });
});
