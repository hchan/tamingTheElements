import { afterEach, describe, expect, it, vi } from 'vitest';
import { overrideSharperFixes, sharperFixes, SHARPER_DEFAULTS } from '../../src/core/agents/scripted-ai/arcade-sharper';
import { AI_KNOBS_ENV, aiKnobOverrideLabel, sharperOverride, standStillOverride } from '../../tools/sim/ai-knob-override';
import { runMatch } from '../../tools/sim/run-match-sim';
import { RACES } from '../../tools/sim/run-match-types';

// TTE_AI_KNOBS names for the five dark rules of idea computer-uses-every-move-1228.
const ALL = 'clinchStrike,firstMove,strikeReach,shotReach,lineStep';

afterEach(() => {
  vi.unstubAllEnvs();
  overrideSharperFixes();
});

describe('TTE_AI_KNOBS and the rules of computer-uses-every-move-1228', () => {
  it('parses the names', () => {
    expect(sharperOverride(undefined)).toEqual({});
    expect(sharperOverride('wallReach, lineStep')).toEqual({ lineStep: true });
    expect(sharperOverride(ALL)).toEqual({ clinchStrike: true, firstMove: true, strikeReach: true, shotReach: true, lineStep: true });
    expect(standStillOverride(ALL)).toEqual({});
    expect(aiKnobOverrideLabel(ALL)).toBe(ALL);
  });

  it('reaches the match runner, and is gone again without the variable', () => {
    const [raceA = 'fire', raceB = 'water'] = RACES;
    const play = (): unknown => runMatch({ raceA, raceB, agentA: 'scripted', agentB: 'scripted', seed: 1, level: 1, difficulty: 1, aIsTeam0: true, maxTicks: 5 });
    vi.stubEnv(AI_KNOBS_ENV, 'strikeReach');
    play();
    expect(sharperFixes()).toEqual({ ...SHARPER_DEFAULTS, strikeReach: true });
    vi.stubEnv(AI_KNOBS_ENV, '');
    play();
    expect(sharperFixes()).toEqual(SHARPER_DEFAULTS);
  });
});
