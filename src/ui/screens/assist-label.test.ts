import { describe, expect, it } from 'vitest';
import { ASSIST_TABLE } from '@core/index';
import { assistLabel, assistVariantCount, assistVariantText, stepAssistVariant } from './assist-label';

describe('assistLabel', () => {
  it('shows with the real rules, and is hidden with assists off', () => {
    expect(assistLabel('fiara')).toBe('Assist: Heal');
    expect(assistLabel('fiara', false)).toBeUndefined();
  });
  it('labels a hero of each kind when enabled', () => {
    expect(assistLabel('curomo', true)).toBe('Assist: Projectile');
    expect(assistLabel('cyclonius', true)).toBe('Assist: Anti-air');
    expect(assistLabel('fiara', true)).toBe('Assist: Heal');
    expect(assistLabel('lavax', true)).toBe('Assist: Pressure');
    expect(assistLabel('ishimi', true)).toBe('Assist: Trap');
  });
  it('is undefined for an unknown hero', () => {
    expect(assistLabel('nobody', true)).toBeUndefined();
  });
  it('maps every table row to a clean label', () => {
    for (const r of ASSIST_TABLE) {
      const l = assistLabel(r.hero, true);
      expect(l, r.hero).toMatch(/^Assist: \S/);
      expect(l, r.hero).not.toMatch(/classic|arcade|ruleset|capture/i);
    }
  });
});

describe('assist variants', () => {
  it('names alpha, beta and gamma and wraps', () => {
    expect(assistVariantText('curomo', 0)).toBe('Assist Alpha: Projectile');
    expect(assistVariantText('curomo', 1)).toMatch(/^Assist Beta: /);
    expect(assistVariantText('curomo', 2)).toMatch(/^Assist Gamma: /);
    expect(assistVariantText('cyclonius', 2)).toBeUndefined();
    expect(assistVariantCount('curomo')).toBe(3);
    expect(stepAssistVariant('curomo', 2, 1)).toBe(0);
    expect(stepAssistVariant('curomo', 0, -1)).toBe(2);
    expect(stepAssistVariant('nobody', 0, 1)).toBe(0);
  });
});

describe('assistVariantCount (mutation-probe-hud-ui-1216)', () => {
  it('is 0 for an unknown hero', () => {
    expect(assistVariantCount('nobody')).toBe(0);
  });
});
