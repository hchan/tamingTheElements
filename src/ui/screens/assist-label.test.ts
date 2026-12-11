import { describe, expect, it } from 'vitest';
import { ASSIST_TABLE } from '@core/index';
import { assistLabel } from './assist-label';

describe('assistLabel', () => {
  it('is hidden with the real rules (assists are dark)', () => {
    expect(assistLabel('fiara')).toBeUndefined();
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
      expect(l, r.hero).toBeTruthy();
      expect(l, r.hero).not.toMatch(/classic|arcade|ruleset|capture/i);
    }
  });
});
