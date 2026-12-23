import { describe, expect, it } from 'vitest';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { SimEventKind } from '../../sim/events';
import { createMatch } from '../../sim/match';
import { step } from '../../sim/step';
import { skipIntro } from '../../sim/systems/arcade/round-testkit';
import { createObservationView } from '../agent';
import { ArcadeTactics } from './arcade';
import { AI_NORMAL, RUSHDOWN } from './arcade-ai';
import { SETUP } from './arcade-test-kit';

const TICKS = 3000;

/** Stepped 2v2 Arcade match with yAssist on; side 0 is driven by ArcadeTactics (assist call knob `on`), side 1 by the same AI with the knob off. Returns side 0's assistCalled count. */
function play(on: boolean, seed = 2): number {
  const w = skipIntro(createMatch({
    ...SETUP, seed, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, yAssist: true },
    p1: [{ character: characterId('fiara'), xp: 1, assist: 1 }, { character: characterId('pax'), xp: 1, assist: 2 }],
    p2: [{ character: characterId('pax'), xp: 1 }, { character: characterId('fiara'), xp: 1 }],
  }));
  const kit = ['none', 'none'] as const;
  const ai0 = new ArcadeTactics(AI_NORMAL, RUSHDOWN, false, kit, true, false, false, false, 0, on);
  const ai1 = new ArcadeTactics(AI_NORMAL, RUSHDOWN, false, kit, true, false, false, false, 0, false);
  let calls = 0;
  for (let i = 0; i < TICKS; i++) {
    const evs = step(w, [ai0.apply(createObservationView(w, 0), 0), ai1.apply(createObservationView(w, 1), 1)]);
    calls += evs.filter((e) => e.kind === SimEventKind.assistCalled && (e as unknown as { team: number }).team === 0).length;
  }
  return calls;
}

describe('the Arcade AI assist call over a stepped 2v2 match (yAssist on)', () => {
  it('knob on: the AI emits assistCalled at least once; knob off: never', () => {
    const on = play(true);
    const off = play(false);
    expect(on).toBe(5); // pinned seeded value (seed 2, Normal Rushdown, 3000 ticks)
    expect(off).toBe(0);
  });

  it('seed 11: a refused press ages out of the view, so the AI calls again (was 0 calls)', () => {
    expect(play(true, 11)).toBeGreaterThanOrEqual(1);
  });
});
