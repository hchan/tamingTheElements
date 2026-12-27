import { afterEach, describe, expect, it, vi } from 'vitest';
import { overrideStandStillFixes, STAND_STILL_DEFAULTS, standStillFixes } from '../../src/core/agents/scripted-ai/arcade-stand-still';
import { AI_KNOBS_ENV, aiKnobOverrideLabel, standStillOverride } from '../../tools/sim/ai-knob-override';
import { type MatchResult, runMatch } from '../../tools/sim/run-match';

// TTE_AI_KNOBS names for the four rules against standing still (idea computer-opponent-stands-still-1227).
const ALL = 'buffWalk,wallReach,snagRoom,rockRoom';
const play = (): MatchResult => runMatch({ raceA: 'ouroth', raceB: 'zephra', seed: 1, aIsTeam0: true, agentA: 'scripted', agentB: 'scripted', ruleset: 'arcade', aiLevel: 5, level: 1, difficulty: 1 });

describe('TTE_AI_KNOBS and the rules against standing still', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    overrideStandStillFixes();
  });

  it('parses the names', () => {
    expect(standStillOverride(undefined)).toEqual({});
    expect(standStillOverride('hyperChain, wallReach')).toEqual({ wallReach: true });
    expect(standStillOverride(ALL)).toEqual({ buffWalk: true, wallReach: true, snagRoom: true, rockRoom: true });
    expect(aiKnobOverrideLabel(ALL)).toBe(ALL);
  });

  it('runMatch plays with them and goes back to the shipped rules without them', () => {
    const shipped = play();
    vi.stubEnv(AI_KNOBS_ENV, ALL);
    const forced = play();
    expect(standStillFixes()).toEqual({ buffWalk: true, wallReach: true, snagRoom: true, rockRoom: true });
    expect(forced).not.toEqual(shipped);
    vi.unstubAllEnvs();
    expect(play()).toEqual(shipped);
    expect(standStillFixes()).toEqual(STAND_STILL_DEFAULTS);
  });
});
