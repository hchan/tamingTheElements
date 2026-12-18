import { describe, expect, it } from 'vitest';
import { ALL_ABILITIES } from '../data/abilities-all';
import { describeAbility, renderAbilityDescription } from './describe';

describe('renderAbilityDescription buff speed wording', () => {
  const cd = 'Cooldown : 100ms <br/>';
  it('negative delta prints the magnitude as a reduction', () => {
    expect(renderAbilityDescription({ type: 'Buff', speedDelta: -3, cooldownMs: 100 })).toBe(
      `Type : Buff<br/>Reduce Opponent's speed : 3<br/>${cd}`,
    );
  });
  it('positive delta prints a speed increase', () => {
    expect(renderAbilityDescription({ type: 'Buff', speedDelta: 4, cooldownMs: 100 })).toBe(
      `Type : Buff<br/>Speed Increase : 4<br/>${cd}`,
    );
  });
  it('zero delta is an increase, not a reduction', () => {
    expect(renderAbilityDescription({ type: 'Buff', speedDelta: 0, cooldownMs: 100 })).toBe(
      `Type : Buff<br/>Speed Increase : 0<br/>${cd}`,
    );
  });
});

describe('describeAbility additional text precedence', () => {
  it('a def-carried description overrides the set A legacy text', () => {
    const fireball = ALL_ABILITIES.find((a) => a.id === 'fireball');
    if (!fireball) throw new Error('fireball');
    const withOwn = { ...fireball, description: 'own text' };
    expect(describeAbility(withOwn, 0).additional).toBe('own text');
    expect(describeAbility(fireball, 0).additional).toBe(
      'Project grows in width and increases amount of damage done over distance',
    );
  });
});
