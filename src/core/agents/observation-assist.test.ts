import { describe, expect, it } from 'vitest';
import { ASSIST_COOLDOWN_TICKS } from '../data/arcade-assist';
import { characterId } from '../data/ids';
import { DEFAULT_SIM_FLAGS } from '../flags';
import { Cmd } from '../sim/commands';
import { hash } from '../sim/hash';
import { createMatch, type MatchSetup } from '../sim/match';
import { AssistPhase } from '../sim/state';
import { step } from '../sim/step';
import { skipIntro } from '../sim/systems/arcade/round-testkit';
import type { SimWorld } from '../sim/world';
import { AssistEnd } from '../data/arcade';
import { assistEndName, assistObservation } from './observation-assist';

function build(assist: boolean): SimWorld {
  const setup: MatchSetup = {
    simVersion: 166,
    seed: 5,
    flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, yAssist: assist },
    chapter: 1,
    difficulty: 1,
    p1: [
      { character: characterId('fiara'), xp: 1, assist: 1 },
      { character: characterId('pax'), xp: 1, assist: 2 },
    ],
    p2: [{ character: characterId('pax'), xp: 1 }],
  };
  return skipIntro(createMatch(setup));
}

describe('assistObservation', () => {
  it('is undefined without yAssist', () => {
    expect(assistObservation(build(false).state, 0)).toBeUndefined();
  });

  it('shows ready, then entering and cooling for the caller, mirrored for the opponent, without mutating', () => {
    const w = build(true);
    const before = hash(w.state);
    const a = assistObservation(w.state, 0);
    expect(a?.own).toEqual({ phase: AssistPhase.none, readyIn: 0, assistant: -1, pressPending: false });
    expect(a?.canCall).toBe(true);
    expect(hash(w.state)).toBe(before);
    step(w, [Cmd.assist, 0]);
    const own = assistObservation(w.state, 0);
    expect(own?.own.phase).toBe(AssistPhase.entering);
    expect(own?.own.readyIn).toBeGreaterThan(ASSIST_COOLDOWN_TICKS - 3);
    expect(own?.canCall).toBe(false);
    const other = assistObservation(w.state, 1);
    expect(other?.opponent.phase).toBe(AssistPhase.entering);
    expect(other?.own.readyIn).toBe(0);
    expect(other?.canCall).toBe(true);
  });
});

describe('assistEndName', () => {
  it('names every AssistEnd reason, including hit', () => {
    expect(assistEndName(AssistEnd.hit)).toBe('hit');
    expect(Object.values(AssistEnd).map(assistEndName)).toEqual(['left', 'hit', 'koSwap', 'roundReset']);
    expect(assistEndName(99)).toBe('unknown');
  });
});
