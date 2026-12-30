// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { Cmd, DEFAULT_SIM_FLAGS, SIM_VERSION, createMatch, step, type CharacterId, type Command } from '@core/index';
import { heroFacts } from './hero-facts';
import { heroProfile } from './hero-info';

const IDLE = 0 as Command;
const MORBLASS = 'morblass' as CharacterId;

/** Health `shooter` (0 Morblass, 1 Fiara) takes off the other with one second-slot shot, after Ice Blast has chilled Fiara or not. */
function shot(shooter: 0 | 1, chill: boolean): number {
  const w = createMatch({
    simVersion: SIM_VERSION, seed: 9, chapter: 1, difficulty: 1,
    flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withOverTime: true },
    p1: [{ character: MORBLASS, xp: 0 }], p2: [{ character: 'fiara' as CharacterId, xp: 0 }],
  });
  for (let i = 0; i < 100; i++) step(w, [IDLE, IDLE]);
  const s = w.state;
  const place = (): void => {
    s.x[0] = 600; s.px[0] = 600; s.x[1] = 800; s.px[1] = 800;
    s.y[1] = s.y[0] ?? 0; s.py[1] = s.y[0] ?? 0;
  };
  place();
  const speed = s.speed[1] ?? 0;
  step(w, [chill ? ((Cmd.primary | Cmd.right)) : IDLE, IDLE]);
  for (let t = 0; t < 70; t++) step(w, [IDLE, IDLE]);
  expect((s.speed[1] ?? 0) < speed).toBe(chill);
  place();
  for (const i of [0, 1]) { s.hp[i] = 50; s.maxHp[i] = 100; }
  const victim = 1 - shooter;
  step(w, shooter === 0 ? [(Cmd.secondary | Cmd.right), IDLE] : [IDLE, (Cmd.secondary | Cmd.left)]);
  for (let t = 0; t < 50 && s.hp[victim] === 50; t++) step(w, [IDLE, IDLE]);
  return 50 - (s.hp[victim] ?? 0);
}

describe('Ice Blast words match the rules', () => {
  it('a chilled foe deals and takes the same damage: it is slowed, not weakened', () => {
    for (const shooter of [0, 1] as const) {
      const plain = shot(shooter, false);
      expect(plain).toBeGreaterThan(0);
      expect(shot(shooter, true)).toBe(plain);
    }
  });

  it('the hero panel does not say Ice Blast weakens the foe', () => {
    const line = heroProfile(MORBLASS, undefined, heroFacts(MORBLASS)).abilities.find((a) => a.name === 'Ice Blast')?.description ?? '';
    expect(line).toMatch(/foe moves 2 slower/);
    expect(line).not.toMatch(/weaken/i);
  });
});
