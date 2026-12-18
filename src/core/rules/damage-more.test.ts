import { describe, expect, it } from 'vitest';
import { computeDamage } from './damage';

const base = { base: 10, attackerMult: 1, attEl: 'fire' as const, defEl: 'fire' as const, defReductionPct: 0 };

describe('computeDamage attacker multiplier', () => {
  it('multiplies by the attacker multiplier (not divides)', () => {
    expect(computeDamage({ ...base, attackerMult: 2 })).toBe(20);
    expect(computeDamage({ ...base, attackerMult: 0.5 })).toBe(5);
  });
  it('applies multiplier before the elemental factor and the reduction', () => {
    const d = computeDamage({ ...base, attackerMult: 2, attEl: 'water', defEl: 'fire', defReductionPct: 50 });
    expect(d).toBe(((10 * 2 * 1.25) * 50) / 100);
  });
  it('keeps a negative zero (legacy: only strictly negative damage is clamped)', () => {
    expect(Object.is(computeDamage({ ...base, attackerMult: -1, base: 0, defReductionPct: -5 }), -0)).toBe(true);
  });
});
