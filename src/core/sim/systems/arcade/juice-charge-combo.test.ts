import { describe, expect, it } from 'vitest';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { Cmd } from '../../commands';
import { SimEventKind, type SimEvent } from '../../events';
import { createMatch } from '../../match';
import { step } from '../../step';
import { createRenderView } from '../../view';
import { skipIntro } from './round-testkit';

/**
 * Moved from tests/e2e/arcade-juice.spec.ts ("Arcade: flash, damage numbers and combo counter"): Curomo's Charge arrives with
 * a stunning hit, Ice Shock then lands as the combo's second hit; the combo counter reads 2 or more for the attacker's team and
 * the hyper meter gains more for the attacker than for the victim (WP-arcade-meter), both from the hits.
 */
function fight(): { hits: SimEvent[]; combo: [number, number]; meter: [number, number]; hp: number; maxHp: number } {
  const world = skipIntro(createMatch({
    simVersion: 1, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('curomo'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  }));
  const s = world.state;
  s.x[0] = 700; s.y[0] = 380; s.dir[0] = 0;
  s.x[1] = 780; s.y[1] = 380; s.dir[1] = 4;
  const hp0 = s.hp[1] ?? 0;
  const view = createRenderView(world);
  const hits: SimEvent[] = [];
  for (let t = 0; t < 20 && hits.length === 0; t++) hits.push(...step(world, [Cmd.charge, 0]).filter((e) => e.kind === SimEventKind.hitConfirmed));
  for (let t = 0; t < 8; t++) hits.push(...step(world, [Cmd.primary, 0]).filter((e) => e.kind === SimEventKind.hitConfirmed));
  const a = view.arcade();
  return { hits, combo: [a?.comboHits[0] ?? 0, a?.comboHits[1] ?? 0], meter: [a?.meter[0] ?? 0, a?.meter[1] ?? 0], hp: hp0 - (s.hp[1] ?? 0), maxHp: s.maxHp[1] ?? 1 };
}

describe('arcade hit juice numbers (sim side)', () => {
  it('a Charge arrival then Ice Shock is a two-hit combo for team 0, and the foe loses health', () => {
    const r = fight();
    expect(r.hits.length).toBeGreaterThanOrEqual(2);
    expect(r.combo[0]).toBeGreaterThanOrEqual(2);
    expect(r.combo[1]).toBe(0);
    expect(r.hp).toBeGreaterThan(0);
  });

  it('the attacker gains more hyper meter than the victim, and the victim gains some', () => {
    const r = fight();
    expect(r.meter[1]).toBeGreaterThan(0);
    expect(r.meter[0]).toBeGreaterThan(r.meter[1]);
    // The victim's gain is floor(dealt * 600 / maxHp) per hit (the design number), so the total sits within one point per hit.
    const exact = Math.floor((r.hp * 600) / r.maxHp);
    expect(r.meter[1]).toBeLessThanOrEqual(exact);
    expect(r.meter[1]).toBeGreaterThanOrEqual(exact - r.hits.length);
  });
});
