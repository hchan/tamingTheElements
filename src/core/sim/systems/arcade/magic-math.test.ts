import { describe, expect, it } from 'vitest';
import { MAGIC_MAX, MAGIC_ORB, MAGIC_REGEN, MAGIC_SPELLS, MAGIC_START, MagicSpell } from '../../../data/arcade-magic';
import { canAfford, orbsOf, regenStep, spend, ticksToAfford } from './magic-math';

const SPELLS: MagicSpell[] = [
  MagicSpell.Cleanse,
  MagicSpell.PartnerCleanse,
  MagicSpell.Heal,
  MagicSpell.Remove,
  MagicSpell.Freeze,
  MagicSpell.Ember,
  MagicSpell.Gale,
  MagicSpell.Stoneskin,
];

describe('magic-math', () => {
  it('regen adds MAGIC_REGEN per tick and caps at MAGIC_MAX', () => {
    expect(regenStep(0)).toBe(2);
    expect(regenStep(MAGIC_START, 10)).toBe(1020);
    expect(regenStep(MAGIC_MAX - 1)).toBe(MAGIC_MAX);
    expect(regenStep(MAGIC_MAX)).toBe(MAGIC_MAX);
    expect(regenStep(0, 100000)).toBe(MAGIC_MAX);
  });

  it('clamps a negative pool to 0', () => {
    expect(regenStep(-50)).toBe(0);
  });

  it('canAfford and spend use the table cost', () => {
    expect(canAfford(999, MagicSpell.Cleanse)).toBe(false);
    expect(canAfford(1000, MagicSpell.Cleanse)).toBe(true);
    expect(canAfford(1999, MagicSpell.Freeze)).toBe(false);
    expect(spend(3000, MagicSpell.Freeze)).toBe(1000);
    expect(spend(1000, MagicSpell.Heal)).toBe(0);
  });

  it('a refused spend leaves the pool unchanged', () => {
    expect(spend(999, MagicSpell.Ember)).toBe(999);
    expect(spend(1999, MagicSpell.Freeze)).toBe(1999);
    expect(spend(0, MagicSpell.Cleanse)).toBe(0);
  });

  it('ticksToAfford rounds up and is 0 when affordable', () => {
    expect(ticksToAfford(1000, MagicSpell.Cleanse)).toBe(0);
    expect(ticksToAfford(3000, MagicSpell.Freeze)).toBe(0);
    expect(ticksToAfford(0, MagicSpell.Cleanse)).toBe(500);
    expect(ticksToAfford(0, MagicSpell.Freeze)).toBe(1000);
    expect(ticksToAfford(999, MagicSpell.Cleanse)).toBe(1); // 1 missing, regen 2: rounds up
    expect(ticksToAfford(997, MagicSpell.Cleanse)).toBe(2); // 3 missing: 1.5 up to 2
    expect(ticksToAfford(998, MagicSpell.Cleanse)).toBe(1); // 2 missing: exact
  });

  it('waiting ticksToAfford ticks makes the spell affordable, one fewer does not', () => {
    for (const spell of SPELLS) {
      for (let magic = 0; magic <= MAGIC_MAX; magic += 7) {
        const t = ticksToAfford(magic, spell);
        expect(canAfford(regenStep(magic, t), spell)).toBe(true);
        if (t > 0) expect(canAfford(regenStep(magic, t - 1), spell)).toBe(false);
      }
    }
  });

  it('orbsOf floors to whole orbs', () => {
    expect(orbsOf(0)).toBe(0);
    expect(orbsOf(999)).toBe(0);
    expect(orbsOf(MAGIC_ORB)).toBe(1);
    expect(orbsOf(2999)).toBe(2);
    expect(orbsOf(MAGIC_MAX)).toBe(3);
  });

  it('every cost is a whole number of orbs, within the pool', () => {
    for (const spell of SPELLS) {
      const s = MAGIC_SPELLS[spell];
      expect(s.cost % MAGIC_ORB).toBe(0);
      expect(s.cost).toBeGreaterThan(0);
      expect(s.cost).toBeLessThanOrEqual(MAGIC_MAX);
      expect(Number.isInteger(s.lockTicks)).toBe(true);
    }
    expect(MAGIC_MAX % MAGIC_ORB).toBe(0);
    expect(MAGIC_START % MAGIC_ORB).toBe(0);
  });

  it('results are integers', () => {
    for (const spell of SPELLS) {
      for (const m of [0, 1, 3, 997, 1001, 2999, MAGIC_MAX]) {
        expect(Number.isInteger(regenStep(m, 3))).toBe(true);
        expect(Number.isInteger(spend(m, spell))).toBe(true);
        expect(Number.isInteger(ticksToAfford(m, spell))).toBe(true);
        expect(Number.isInteger(orbsOf(m))).toBe(true);
      }
    }
    expect(MAGIC_REGEN).toBe(2);
  });
});
