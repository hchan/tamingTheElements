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
import * as rules from './arcade-devil';
import { SETUP } from './arcade-test-kit';

// ArcadeTactics has no constructor seam for the dark devil rule (the flags are module constants read as default
// arguments), so the call it makes is wrapped: `rule.on` appends both flags, off appends both flags false.
const rule = { on: false };
type Wanted = (...args: unknown[]) => boolean;
const realWanted = rules.devilPlantWanted as unknown as Wanted;
vi.spyOn(rules, 'devilPlantWanted').mockImplementation((...args: unknown[]) =>
  rule.on ? realWanted(...args, true, true) : realWanted(...args, false, false));

const TICKS = 120;
const FOE_DX = 160;

/** Side 0 (cyclonius, AI) faces an idle rokcore FOE_DX px away on the same row; counts the AI's plant commands. */
function play(on: boolean): { plants: number; firstPlant: number } {
  rule.on = on;
  const w = skipIntro(createMatch({
    ...SETUP, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
    p1: [{ character: characterId('cyclonius'), xp: 1 }],
    p2: [{ character: characterId('rokcore'), xp: 1 }],
  }));
  const s = w.state;
  s.x[0] = 400; s.y[0] = 300; s.x[1] = 400 + FOE_DX; s.y[1] = 300; s.hp[0] = 10_000; s.hp[1] = 10_000;
  const ai = new ArcadeTactics(AI_NORMAL, ZONER);
  let plants = 0;
  let firstPlant = -1;
  for (let i = 0; i < TICKS; i++) {
    const cmd = ai.apply(createObservationView(w, 0), 0);
    if ((cmd & Cmd.trap) !== 0) { plants++; if (firstPlant < 0) firstPlant = i; }
    step(w, [cmd, 0]);
  }
  return { plants, firstPlant };
}

describe('the Arcade AI Dust Devil plant over a stepped 1v1 match (rule forced on through the devilPlantWanted call)', () => {
  it('flag on: cyclonius issues a plant command at once; flag off: only the ordinary late one', () => {
    const on = play(true);
    expect(on.plants).toBe(1); // seeded SETUP, identical on two runs: one plant, then the stacked plant guards (own-trap, trapIn, team cap, spot) block a second within 120 ticks
    expect(on.firstPlant).toBe(0); // planted on the first AI tick
    expect(on.firstPlant).toBeLessThan(TICKS);
    expect(play(true)).toEqual(on); // same match, same plant tick
    // Rule off, no plant on sight: only the ordinary trap rule, near the end of the window (SIM_VERSION 194; none before).
    expect(play(false)).toEqual({ plants: 1, firstPlant: 116 });
  });
});
