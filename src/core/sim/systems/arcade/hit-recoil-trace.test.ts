import { describe, expect, it } from 'vitest';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { Cmd } from '../../commands';
import { createMatch } from '../../match';
import { step } from '../../step';
import { skipIntro } from './round-testkit';

// Pins the sim half of e2e hit-feel-capture.spec.ts: after one light strike the defender is shoved away from the attacker (never back
// toward it) and the attacker is not dragged along. The lunge is view-only (hit-feel.test.ts "attacker lunge").
describe('plain hit recoil over 16 ticks (fiara vs treenoc)', () => {
  it('pushes the defender away at least 10 px, monotonically, and leaves the attacker put', () => {
    const w = skipIntro(createMatch({
      simVersion: 4, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
      p1: [{ character: characterId('fiara'), xp: 1 }], p2: [{ character: characterId('treenoc'), xp: 1 }],
    }));
    const s = w.state;
    s.x[0] = 500; s.y[0] = 300; s.x[1] = 580; s.y[1] = 300; s.dir[0] = 0;
    s.hp[1] = 10_000;
    const start = s.hp[1];
    let landed = false;
    for (const cmd of [Cmd.secondary, Cmd.primary]) {
      for (let i = 0; i < 30 && !landed; i++) {
        step(w, [cmd, 0]);
        landed = (s.hp[1]) < start;
      }
    }
    expect(landed, 'a light strike lands').toBe(true);
    const foe = [s.x[1]];
    const me0 = s.x[0];
    for (let t = 0; t < 16; t++) { step(w, [0, 0]); foe.push(s.x[1]); }
    expect((foe.at(-1) ?? 0) - (foe[0] ?? 0), 'defender recoils away').toBeGreaterThanOrEqual(10);
    for (let i = 1; i < foe.length; i++) expect(foe[i] ?? NaN, `tick ${String(i)}`).toBeGreaterThanOrEqual(foe[i - 1] ?? NaN);
    expect(Math.abs((s.x[0]) - me0), 'attacker is not dragged').toBeLessThanOrEqual(40);
  });
});
