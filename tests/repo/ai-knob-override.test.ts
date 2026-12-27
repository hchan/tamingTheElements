import { afterEach, describe, expect, it, vi } from 'vitest';
import { createObservationView } from '../../src/core/agents/agent';
import { SETUP } from '../../src/core/agents/scripted-ai/arcade-test-kit';
import { characterId } from '../../src/core/data/ids';
import { DEFAULT_SIM_FLAGS } from '../../src/core/flags';
import { METER_MAX } from '../../src/core/data/arcade';
import { now } from '../../src/core/sim/clock';
import { Cmd } from '../../src/core/sim/commands';
import { SimEventKind, type SimEvent } from '../../src/core/sim/events';
import { createMatch } from '../../src/core/sim/match';
import { ARCADE_E, ARCADE_TEAM_BASE, ArcadeE, ArcadeT } from '../../src/core/sim/state';
import { step } from '../../src/core/sim/step';
import { skipIntro } from '../../src/core/sim/systems/arcade/round-testkit';
import { AI_KNOBS_ENV, aiKnobOverrideLabel, assistCallOverride, hyperChainOverride, parseAiKnobOverride } from '../../tools/sim/ai-knob-override';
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

/**
 * Chained supers of a tool team agent over 40 ticks: team 0 (full meter) has just started its own super and the foe is held
 * stunned inside a live combo, so only the chain knob decides whether a second, fresh Super press follows.
 */
function chainedSupers(aiLevel: number): number {
  const w = skipIntro(createMatch({
    ...SETUP, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
    p1: [{ character: characterId('sindarosa'), xp: 1 }, { character: characterId('cyclonius'), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  }));
  const s = w.state;
  s.x[0] = 400; s.x[2] = 1200; s.hp[2] = 100_000;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.meter] = METER_MAX;
  const ai = makeTeamAgent('scripted', ['sindarosa', 'cyclonius'], 'pax', 0, aiLevel);
  const started: SimEvent[] = step(w, [Cmd.super, 0]).filter((e) => e.kind === SimEventKind.superStarted);
  expect(started).toHaveLength(1);
  for (let i = 0; i < 40; i++) {
    s.arcade[2 * ARCADE_E + ArcadeE.stunUntil] = now(s) + 30;
    s.arcade[ARCADE_TEAM_BASE + ArcadeT.comboHits] = 3;
    const cmd = ai.observe(createObservationView(w, 0), i);
    started.push(...step(w, [cmd, 0]).filter((e) => e.kind === SimEventKind.superStarted));
  }
  return started.filter((e) => e['chained'] === 1).length;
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

  it('parses hyperChain, alone or beside assist', () => {
    expect(parseAiKnobOverride('hyperChain')).toEqual(['hyperChain']);
    expect(hyperChainOverride(undefined)).toBe(false);
    expect(hyperChainOverride('assist')).toBe(false);
    expect(hyperChainOverride('assist, hyperChain')).toBe(true);
    expect(assistCallOverride('hyperChain')).toBe(false);
    expect(aiKnobOverrideLabel('assist, hyperChain')).toBe('assist,hyperChain');
  });

  it('labels balance params only when set (same object otherwise)', () => {
    expect(withForcedFlags(FULL_PARAMS, undefined, undefined)).toBe(FULL_PARAMS);
    expect(withForcedFlags(FULL_PARAMS, undefined, 'assist')).toEqual({ ...FULL_PARAMS, aiKnobs: 'assist' });
  });

  it('ScriptedAI calls an assist with or without the override (the knob ships on since SIM_VERSION 183)', () => {
    const shipped = assistCalls();
    expect(shipped).toBeGreaterThan(0);
    vi.stubEnv(AI_KNOBS_ENV, 'assist');
    expect(assistCalls()).toBe(shipped);
  });

  it('ScriptedAI chains the partner super with the override and never without, and Easy never', () => {
    expect(chainedSupers(3)).toBe(0);
    vi.stubEnv(AI_KNOBS_ENV, 'hyperChain');
    expect(chainedSupers(3)).toBe(1);
    expect(chainedSupers(5)).toBe(1);
    expect(chainedSupers(1)).toBe(0);
  });

  it('an unknown name throws when a ScriptedAI is built', () => {
    vi.stubEnv(AI_KNOBS_ENV, 'nope');
    expect(() => makeTeamAgent('scripted', ['fiara'], 'pax', 0, 3)).toThrow(/unknown AI knob/);
  });
});
