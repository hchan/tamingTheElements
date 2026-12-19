import { describe, expect, it } from 'vitest';
import { ASSIST_VARIANTS } from '@core/index';
import { ASSIST_KIND_LABEL, ASSIST_VARIANT_NAMES, assistLabel, assistVariantCount, assistVariantText, stepAssistVariant } from './assist-label';

const TABLE = [
  { hero: 'A', kind: 'heal' },
  { hero: 'B', kind: 'antiAir' },
] as unknown as Parameters<typeof assistLabel>[2];

describe('assist-label audit', () => {
  it('assistLabel maps kind per hero, undefined when off or unknown', () => {
    expect(assistLabel('A', true, TABLE)).toBe('Assist: Heal');
    expect(assistLabel('B', true, TABLE)).toBe('Assist: Anti-air');
    expect(assistLabel('A', false, TABLE)).toBeUndefined();
    expect(assistLabel('Z', true, TABLE)).toBeUndefined();
  });

  it('kind labels and variant names are exact', () => {
    expect(ASSIST_KIND_LABEL).toEqual({
      projectile: 'Assist: Projectile',
      antiAir: 'Assist: Anti-air',
      heal: 'Assist: Heal',
      pressure: 'Assist: Pressure',
      trap: 'Assist: Trap',
    });
    expect(ASSIST_VARIANT_NAMES).toEqual(['Alpha', 'Beta', 'Gamma']);
  });

  it('unknown hero has zero variants, no text, and steps to 0', () => {
    expect(assistVariantCount('Nobody')).toBe(0);
    expect(assistVariantText('Nobody', 0)).toBeUndefined();
    expect(stepAssistVariant('Nobody', 2, 1)).toBe(0);
  });

  it('variant text and stepping wrap both ways for a real hero', () => {
    const hero = [...ASSIST_VARIANTS.entries()].find(([, v]) => v.length > 1)?.[0] ?? '';
    const n = assistVariantCount(hero);
    expect(n).toBeGreaterThan(1);
    const t = assistVariantText(hero, 0);
    expect(t).toMatch(/^Assist Alpha: [A-Z][a-z-]+$/);
    expect(assistVariantText(hero, n)).toBeUndefined();
    expect(stepAssistVariant(hero, 0, -1)).toBe(n - 1);
    expect(stepAssistVariant(hero, n - 1, 1)).toBe(0);
    expect(stepAssistVariant(hero, 0, 1)).toBe(1);
  });
});
