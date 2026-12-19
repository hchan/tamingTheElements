import { describe, expect, it } from 'vitest';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { Cmd } from '../../sim/commands';
import { createMatch } from '../../sim/match';
import { skipIntro } from '../../sim/systems/arcade/round-testkit';
import { step } from '../../sim/step';
import { createObservationView } from '../agent';
import { ArcadeTactics } from './arcade';
import { AI_NORMAL, ZONER } from './arcade-ai';
import { SETUP } from './arcade-test-kit';

const CAST = Cmd.elemental | Cmd.down;
const TICKS = 200;
const START_HP = 20;

/** A 2v2 Arcade match: side 0 is driven by the AI (bench heal flag as given), side 1 stands idle far away; the partner starts hurt. */
function play(benchHealOn: boolean): { casts: number; endHp: number } {
  const w = skipIntro(createMatch({
    ...SETUP, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
    p1: [{ character: characterId('sindarosa'), xp: 1 }, { character: characterId('cyclonius'), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }, { character: characterId('lavax'), xp: 1 }],
  }));
  const s = w.state;
  s.x[0] = 300; s.y[0] = 300; s.x[2] = 1100; s.y[2] = 300;
  s.hp[1] = START_HP; s.restCap[1] = s.maxHp[1] ?? 0;
  const ai = new ArcadeTactics(AI_NORMAL, ZONER, false, ['none', 'none'], benchHealOn);
  let casts = 0;
  for (let i = 0; i < TICKS; i++) {
    const cmd = ai.apply(createObservationView(w, 0), 0);
    if ((cmd & CAST) === CAST) casts++;
    step(w, [cmd, 0]);
  }
  return { casts, endHp: s.hp[1] };
}

describe('the Arcade AI bench heal over a whole 2v2 match (flag passed through the ArcadeTactics seam)', () => {
  it('flag on: a bench-heal command is issued and the benched partner HP rises; flag off: none issued, less HP than with it', () => {
    const on = play(true);
    expect(on.casts).toBe(1); // pinned seeded value (measured twice)
    expect(on.endHp).toBeGreaterThan(START_HP);
    const off = play(false);
    expect(off.casts).toBe(0);
    expect(on.endHp).toBeGreaterThan(off.endHp); // the bench rests slowly by itself; the heal adds on top
  });
});
