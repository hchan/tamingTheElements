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
import * as shell from './arcade-shell';
import { SETUP } from './arcade-test-kit';

// ArcadeTactics has no constructor seam for the dark shell rule (the flags are module constants read as default
// arguments), so the call it makes is wrapped: `rule.on` supplies both flags, off forces both flags false (the shipped defaults are live since SIM_VERSION 177).
const rule = { on: false };
const realWanted = shell.shellPlantWanted;
vi.spyOn(shell, 'shellPlantWanted').mockImplementation((hero, shotIn, traps) =>
  rule.on ? realWanted(hero, shotIn, traps, true, true) : realWanted(hero, shotIn, traps, false, false));

const TICKS = 120;

/** Side 0 (Rokcore, AI) faces a foe on the same row that shoots every other tick; counts the AI's plant commands. */
function play(on: boolean): { plants: number; firstPlant: number } {
  rule.on = on;
  const w = skipIntro(createMatch({
    ...SETUP, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
    p1: [{ character: characterId('rokcore'), xp: 1 }],
    p2: [{ character: characterId('lavax'), xp: 1 }],
  }));
  const s = w.state;
  s.x[0] = 200; s.y[0] = 300; s.x[1] = 800; s.y[1] = 300; s.dir[1] = 4; s.hp[0] = 10_000;
  const ai = new ArcadeTactics(AI_NORMAL, ZONER);
  let plants = 0;
  let firstPlant = -1;
  for (let i = 0; i < TICKS; i++) {
    const cmd = ai.apply(createObservationView(w, 0), 0);
    if ((cmd & Cmd.trap) !== 0) { plants++; if (firstPlant < 0) firstPlant = i; }
    step(w, [cmd, i % 2 === 0 ? Cmd.primary : 0]);
  }
  return { plants, firstPlant };
}

describe('the Arcade AI Stone Shell plant over a stepped 1v1 match (rule forced on through the shellPlantWanted call)', () => {
  it('flag on: Rokcore issues a plant command when a foe shot is incoming; flag off: never', () => {
    const on = play(true);
    expect(on.plants).toBe(1); // exact: one plant per 120-tick run (SETUP seed 11, deterministic)
    expect(on.firstPlant).toBe(26); // first plant on tick 26
    expect(play(false).plants).toBe(0);
  });
});
