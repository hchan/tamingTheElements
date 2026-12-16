import { describe, expect, it } from 'vitest';
import { ASSIST_COOLDOWN_TICKS, ASSIST_ENTRY_TICKS } from '../data/arcade-assist';
import { characterId } from '../data/ids';
import { DEFAULT_SIM_FLAGS } from '../flags';
import { Cmd } from './commands';
import { hash } from './hash';
import { createMatch, type MatchSetup } from './match';
import { AssistPhase } from './state';
import { step } from './step';
import { skipIntro } from './systems/arcade/round-testkit';
import { assistView } from './view-assist';
import type { SimWorld } from './world';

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

describe('assistView', () => {
  it('is empty without yAssist', () => {
    expect(assistView(build(false).state)).toEqual([]);
  });

  it('reports ready, entering, then cooling, and never mutates state', () => {
    const w = build(true);
    expect(assistView(w.state)[0]).toEqual({ phase: AssistPhase.none, readyIn: 0, assistant: -1, pressPending: false });
    const before = hash(w.state);
    assistView(w.state);
    expect(hash(w.state)).toBe(before);
    step(w, [Cmd.assist, 0]);
    const v = assistView(w.state)[0];
    expect(v?.phase).toBe(AssistPhase.entering);
    expect(v?.assistant).toBe(1);
    expect(v?.pressPending).toBe(false);
    expect(v?.readyIn).toBeGreaterThan(ASSIST_COOLDOWN_TICKS - 3);
    expect(assistView(w.state)[1]?.readyIn).toBe(0);
    for (let i = 0; i < ASSIST_ENTRY_TICKS + 2; i++) step(w, [0, 0]);
    expect(assistView(w.state)[0]?.phase).toBe(AssistPhase.staying);
    for (let i = 0; i < 100; i++) step(w, [0, 0]);
    const c = assistView(w.state)[0];
    expect(c?.phase).toBe(AssistPhase.none);
    expect(c?.readyIn).toBeGreaterThan(0);
    expect(c?.readyIn).toBeLessThan(ASSIST_COOLDOWN_TICKS);
  });
});
