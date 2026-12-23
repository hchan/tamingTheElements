import { describe, expect, it, vi } from 'vitest';
import { METER_MAX } from '../../data/arcade';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { now } from '../../sim/clock';
import { Cmd } from '../../sim/commands';
import { SimEventKind, type SimEvent } from '../../sim/events';
import { createMatch } from '../../sim/match';
import { ARCADE_E, ARCADE_TEAM_BASE, ArcadeE, ArcadeT } from '../../sim/state';
import { step } from '../../sim/step';
import { skipIntro } from '../../sim/systems/arcade/round-testkit';
import { createObservationView } from '../agent';
import { ArcadeTactics } from './arcade';
import { AI_HARD, ZONER } from './arcade-ai';
import * as chain from './arcade-hyper-chain';
import { SETUP } from './arcade-test-kit';

// ArcadeTactics has no constructor seam for the dark AI knob (a module constant read as a default argument), so the call it makes
// is wrapped: `rule.on` passes `aiOn = true`, off leaves the real default (dark). The sim's own flag is live (DELAYED_HYPER_ENABLED).
const rule = { on: false };
const realChain = chain.hyperChain;
vi.spyOn(chain, 'hyperChain').mockImplementation((level, a, cmd) =>
  rule.on ? realChain(level, a, cmd, true) : realChain(level, a, cmd));

/**
 * Team 0 (AI, two heroes, full meter) starts a super; the foe is kept stunned with a live combo so the AI passes the combo gate,
 * and ArcadeTactics drives side 0 for the next 40 ticks (the 50-tick window). Returns the superStarted events seen.
 */
function play(on: boolean): { started: SimEvent[]; chained: number } {
  rule.on = on;
  const w = skipIntro(createMatch({
    ...SETUP, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
    p1: [{ character: characterId('sindarosa'), xp: 1 }, { character: characterId('cyclonius'), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  }));
  const s = w.state;
  s.x[0] = 400; s.x[2] = 1200; s.hp[2] = 100_000;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.meter] = METER_MAX;
  const started: SimEvent[] = [];
  const ai = new ArcadeTactics(AI_HARD, ZONER);
  started.push(...step(w, [Cmd.super, 0]).filter((e) => e.kind === SimEventKind.superStarted));
  for (let i = 0; i < 40; i++) {
    s.arcade[2 * ARCADE_E + ArcadeE.stunUntil] = now(s) + 30;
    s.arcade[ARCADE_TEAM_BASE + ArcadeT.comboHits] = 3;
    const cmd = ai.apply(createObservationView(w, 0), 0);
    started.push(...step(w, [cmd, 0]).filter((e) => e.kind === SimEventKind.superStarted));
  }
  return { started, chained: started.filter((e) => e['chained'] === 1).length };
}

describe('the Arcade AI hyper chain over a stepped match (knob forced on through the hyperChain call)', () => {
  it('knob on: the AI chains the partner (a chained superStarted); knob off: none', () => {
    const on = play(true);
    expect(on.started).toHaveLength(2); // the opening super plus one chained link (measured)
    expect(on.chained).toBe(1);
    const off = play(false);
    expect(off.started).toHaveLength(1);
    expect(off.chained).toBe(0);
  });
});
