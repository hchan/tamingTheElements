import { afterEach, describe, expect, it, vi } from 'vitest';
import { createObservationView } from '../../src/core/agents/agent';
import { SETUP } from '../../src/core/agents/scripted-ai/arcade-test-kit';
import { characterId } from '../../src/core/data/ids';
import { DEFAULT_SIM_FLAGS } from '../../src/core/flags';
import { SimEventKind } from '../../src/core/sim/events';
import { createMatch } from '../../src/core/sim/match';
import { step } from '../../src/core/sim/step';
import { skipIntro } from '../../src/core/sim/systems/arcade/round-testkit';
import { AI_KNOBS_ENV, aiKnobOverrideLabel, assistCallOverride, parseAiKnobOverride } from '../../tools/sim/ai-knob-override';
import { FULL_PARAMS, withForcedFlags } from '../../tools/sim/balance';
import { makeTeamAgent } from '../../tools/sim/run-match-agents';

const TICKS = 3000;
const SEED = 2; // pinned: Normal AI calls an assist on this seed (arcade-assist-call-match.test.ts)

/** assistCalled events over a stepped 2v2 Arcade match (yAssist on) between two tool team agents. */
function assistCalls(): number {
  const w = skipIntro(createMatch({
    ...SETUP, seed: SEED, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, yAssist: true },
    p1: [{ character: characterId('fiara'), xp: 1, assist: 1 }, { character: characterId('pax'), xp: 1, assist: 2 }],
    p2: [{ character: characterId('pax'), xp: 1, assist: 1 }, { character: characterId('fiara'), xp: 1, assist: 2 }],
  }));
  const a0 = makeTeamAgent('scripted', ['fiara', 'pax'], 'pax', 0, 3);
  const a1 = makeTeamAgent('scripted', ['pax', 'fiara'], 'fiara', 2, 3);
  let calls = 0;
  for (let i = 0; i < TICKS; i++) {
    const evs = step(w, [a0.observe(createObservationView(w, 0), i), a1.observe(createObservationView(w, 1), i)]);
    calls += evs.filter((e) => e.kind === SimEventKind.assistCalled).length;
  }
  return calls;
}

describe('TTE_AI_KNOBS', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('parses a comma list and throws on an unknown or duplicate name', () => {
    expect(parseAiKnobOverride(undefined)).toEqual([]);
    expect(parseAiKnobOverride(' ')).toEqual([]);
    expect(parseAiKnobOverride('assist')).toEqual(['assist']);
    expect(() => parseAiKnobOverride('assist,bogus')).toThrow(/unknown AI knob "bogus"/);
    expect(() => parseAiKnobOverride('assist,assist')).toThrow(/duplicate/);
    expect(assistCallOverride(undefined)).toBe(false);
    expect(aiKnobOverrideLabel(undefined)).toBeUndefined();
    expect(aiKnobOverrideLabel('assist')).toBe('assist');
  });

  it('labels balance params only when set (same object otherwise)', () => {
    expect(withForcedFlags(FULL_PARAMS, undefined, undefined)).toBe(FULL_PARAMS);
    expect(withForcedFlags(FULL_PARAMS, undefined, 'assist')).toEqual({ ...FULL_PARAMS, aiKnobs: 'assist' });
  });

  it('ScriptedAI calls an assist with the override and never without', () => {
    expect(assistCalls()).toBe(0);
    vi.stubEnv(AI_KNOBS_ENV, 'assist');
    expect(assistCalls()).toBeGreaterThan(0);
  });

  it('an unknown name throws when a ScriptedAI is built', () => {
    vi.stubEnv(AI_KNOBS_ENV, 'nope');
    expect(() => makeTeamAgent('scripted', ['fiara'], 'pax', 0, 3)).toThrow(/unknown AI knob/);
  });
});
