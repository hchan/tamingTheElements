import { describe, expect, it } from 'vitest';
import { DELAYED_HYPER_COST } from '../../../data/arcade-delayed-hyper';
import { METER_MAX } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { AI_HARD } from '../../../agents/scripted-ai/arcade-ai-knobs';
import { hyperChain, ARCADE_AI_HYPER_CHAIN_MIN_COMBO } from '../../../agents/scripted-ai/arcade-hyper-chain';
import { assistObservation } from '../../../agents/observation-assist';
import type { ArcadeView } from '../../../agents/agent';
import { Cmd } from '../../commands';
import { now } from '../../clock';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_TEAM_BASE, ASSIST_T, ASSIST_TEAM_BASE, ArcadeT, AssistPhase, AssistT } from '../../state';
import type { SimWorld } from '../../world';
import { Press } from './buffer';
import { delayedHyperReady } from './delayed-hyper';
import { skipIntro } from './round-testkit';

const T0 = ARCADE_TEAM_BASE;

/** 2v2 world: team 0 has a live super link just started, a full meter and a fresh Super press. */
function world(yAssist: boolean): SimWorld {
  const setup: MatchSetup = {
    simVersion: 174, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, yAssist }, chapter: 1, difficulty: 1,
    p1: ['sindarosa', 'cyclonius'].map((c) => ({ character: characterId(c), xp: 1, assist: 1 })),
    p2: ['pax', 'curomo'].map((c) => ({ character: characterId(c), xp: 1 })),
  };
  const w = skipIntro(createMatch(setup));
  w.state.arcade[T0 + ArcadeT.meter] = METER_MAX;
  w.state.arcade[T0 + ArcadeT.superState] = 1;
  w.state.owner[0] = 0;
  w.state.spawnTick[0] = now(w.state);
  w.state.arcade[T0 + ArcadeT.pressTick + Press.super] = now(w.state) + 1;
  w.state.arcade[T0 + ArcadeT.pressUsed] = 0;
  return w;
}

describe('delayed hyper during an assist (R10)', () => {
  it('chains with no assist running, refuses while the assist is entering', () => {
    const w = world(true);
    expect(w.state.assist.length).toBeGreaterThan(0);
    expect(delayedHyperReady(w, 0, true)).toBe(true);
    w.state.assist[ASSIST_TEAM_BASE + AssistT.phase] = AssistPhase.entering;
    expect(delayedHyperReady(w, 0, true)).toBe(false);
    w.state.assist[ASSIST_TEAM_BASE + AssistT.phase] = AssistPhase.none;
    expect(delayedHyperReady(w, 0, true)).toBe(true);
  });
  it("another team's assist does not block team 0", () => {
    const w = world(true);
    w.state.assist[ASSIST_TEAM_BASE + ASSIST_T + AssistT.phase] = AssistPhase.entering;
    expect(delayedHyperReady(w, 0, true)).toBe(true);
  });
  it('without the assist block the read is false', () => {
    const w = world(false);
    expect(w.state.assist.length).toBe(0);
    expect(delayedHyperReady(w, 0, true)).toBe(true);
  });
  it('the AI adds no Super press while its own assist is on screen', () => {
    const w = world(true);
    const view = (): ArcadeView => ({
      meter: DELAYED_HYPER_COST, oppMeter: 0, selfStun: 0, oppStun: 20, freeze: 0, combo: ARCADE_AI_HYPER_CHAIN_MIN_COMBO, oppCombo: 0,
      superActive: true, superId: 0, prevCmd: 0, partnerPm: 900, assist: assistObservation(w.state, 0),
    } as unknown as ArcadeView);
    expect(hyperChain(AI_HARD, view(), 0, true, true) & Cmd.super).toBe(Cmd.super);
    w.state.assist[ASSIST_TEAM_BASE + AssistT.phase] = AssistPhase.entering;
    expect(hyperChain(AI_HARD, view(), 0, true, true) & Cmd.super).toBe(0);
  });
});
