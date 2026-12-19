import { describe, expect, it, vi } from 'vitest';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { Cmd } from '../../sim/commands';
import { createMatch } from '../../sim/match';
import { step } from '../../sim/step';
import { skipIntro } from '../../sim/systems/arcade/round-testkit';
import { createObservationView } from '../agent';
import { ArcadeTactics } from './arcade';
import { AI_NORMAL, ZONER } from './arcade-ai';
import * as urchin from './arcade-urchin';
import { SETUP } from './arcade-test-kit';

// ArcadeTactics has no constructor seam for the urchin rule (the flags are module constants read as default
// arguments), so the call it makes is wrapped: `gate.on` supplies both flags, off supplies both false (live since SIM_VERSION 163).
const gate = { on: false };
const real = urchin.urchinPlantWanted;
vi.spyOn(urchin, 'urchinPlantWanted').mockImplementation((hero, self, opp, guarding, traps) =>
  gate.on ? real(hero, self, opp, guarding, traps, true, true) : real(hero, self, opp, guarding, traps, false, false));

const TICKS = 120;
const GAP_PX = 100; // foe centre distance: between ARCADE_AI_URCHIN_MIN_PX (72) and ARCADE_AI_URCHIN_MAX_PX (152)

/** Side 0 (Morblass, AI) faces a motionless foe 100 px away; counts the AI's plant commands and whether an own trap was ever live. */
function play(on: boolean): { plants: number; firstPlant: number; planted: boolean } {
  gate.on = on;
  const w = skipIntro(createMatch({
    ...SETUP, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
    p1: [{ character: characterId('morblass'), xp: 1 }],
    p2: [{ character: characterId('fiara'), xp: 1 }],
  }));
  const s = w.state;
  s.x[0] = 400; s.y[0] = 300; s.x[1] = 400 + GAP_PX; s.y[1] = 300; s.hp[0] = 10_000; s.hp[1] = 10_000;
  const ai = new ArcadeTactics(AI_NORMAL, ZONER);
  let plants = 0;
  let firstPlant = -1;
  let seen = false;
  for (let i = 0; i < TICKS; i++) {
    const cmd = ai.apply(createObservationView(w, 0), 0);
    if ((cmd & Cmd.trap) !== 0) { plants++; if (firstPlant < 0) firstPlant = i; }
    step(w, [cmd, 0]);
    if (createObservationView(w, 0).arcade?.traps.some((t) => t.own) === true) seen = true;
  }
  const planted = seen;
  return { plants, firstPlant, planted };
}

describe('the Arcade AI Rime Urchin plant over a stepped 1v1 match (rule forced on through the urchinPlantWanted call)', () => {
  it('flags on: Morblass plants within the first half of a close duel; flags off: never', () => {
    const on = play(true);
    expect(on.plants).toBe(1); // exact: one plant per 120-tick run (SETUP seed 11, deterministic)
    expect(on.firstPlant).toBeLessThan(TICKS / 2);
    expect(on.planted).toBe(true);
    const off = play(false);
    expect(off.plants).toBe(0);
    expect(off.planted).toBe(false);
  });
});
