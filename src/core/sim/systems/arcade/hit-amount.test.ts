import { describe, expect, it } from 'vitest';
import { GUARD_CHIP_PM } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { EventSink, SimEventKind } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_E, ArcadeE } from '../../state';
import type { SimWorld } from '../../world';
import { ABILITY_DEFS } from '../projectile';
import { skipIntro } from './round-testkit';
import { SUPER_DEF, TRAP_BOMB_DEF, TRAP_SPIKE_DEF, applyArcadeHit, arcadeHitAmount, isTrapDef } from './hit';

const LIGHT = ABILITY_DEFS.findIndex((d) => d.id === 'wind-cone');

function duel(attacker = 'fiara', victim = 'treenoc'): SimWorld {
  const setup: MatchSetup = {
    simVersion: 6, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(attacker), xp: 1 }],
    p2: [{ character: characterId(victim), xp: 1 }],
  };
  const world = skipIntro(createMatch(setup));
  const s = world.state;
  s.x[0] = 500; s.y[0] = 300; s.x[1] = 580; s.y[1] = 300; s.dir[0] = 0;
  s.hp[1] = 10_000;
  return world;
}

/** Hits through applyArcadeHit and returns the `damage` event amount (the scale is 1000 on the first hit; 250 when guarded). */
function dealt(world: SimWorld, defIdx: number, base: number, guard = false): { amount: number; expected: number } {
  const s = world.state;
  if (guard) s.arcade[1 * ARCADE_E + ArcadeE.blockUntil] = now(s) + 20;
  const sup = defIdx === SUPER_DEF;
  const expected = arcadeHitAmount(s, 0, 1, base, defIdx, sup, 1000, guard ? GUARD_CHIP_PM : 1000);
  const sink = new EventSink(0);
  applyArcadeHit(world, sink, 0, 0, 1, base, defIdx, 0);
  const ev = sink.events.filter((e) => e.kind === SimEventKind.damage && e['target'] === 1).at(-1);
  if (!ev) throw new Error('no damage');
  return { amount: ev['amount'] ?? NaN, expected };
}

describe('arcadeHitAmount equals the damage event of applyArcadeHit', () => {
  it('plain hit', () => {
    const r = dealt(duel(), LIGHT, 10);
    expect(r.amount).toBeCloseTo(16.17, 9);
    expect(r.amount).toBe(r.expected);
  });
  it('super', () => {
    const r = dealt(duel(), SUPER_DEF, 40);
    expect(r.amount).toBe(44);
    expect(r.amount).toBe(r.expected);
  });
  it('trap: floor (tiny base) and a large base', () => {
    for (const [def, base, pin] of [[TRAP_BOMB_DEF, 1, 22], [TRAP_SPIKE_DEF, 1, 22], [TRAP_BOMB_DEF, 500, 808.5]] as const) {
      const r = dealt(duel(), def, base);
      expect(r.amount).toBeCloseTo(pin, 9);
      expect(r.amount).toBe(r.expected);
    }
    expect(isTrapDef(TRAP_BOMB_DEF) && !isTrapDef(LIGHT) && !isTrapDef(SUPER_DEF)).toBe(true);
  });
  it('guarded chip is GUARD_CHIP_PM of the plain hit', () => {
    const plain = dealt(duel(), LIGHT, 10);
    const g = dealt(duel(), LIGHT, 10, true);
    expect(g.amount).toBe(g.expected);
    expect(g.amount).toBe((plain.amount * GUARD_CHIP_PM) / 1000);
  });
});
