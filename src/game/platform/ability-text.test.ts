import { describe, expect, it } from 'vitest';
import { TICK_MS } from '@core/index';
import { ELEMENTAL_NAMES } from '@core/lazy-index';
import { elementalShown } from './cleanse-info';
import { COMMON_EFFECT, elementalEffect, elementalTitle, secs } from './ability-text';

describe('ability text', () => {
  it('secs rounds ticks to one decimal at 50 Hz', () => {
    expect(secs(50)).toBe('1 s');
    expect(secs(75)).toBe('1.5 s');
    expect(secs(500)).toBe('10 s');
    expect(secs(1000 / TICK_MS)).toBe('1 s');
    expect(secs(1)).toBe('0 s');
  });

  it('elementalShown renames only Cleanse', () => {
    expect(elementalShown('Cleanse')).toBe('Tidecall');
    expect(elementalShown('Blaze')).toBe('Blaze');
  });

  it('elementalTitle goes through the display rename and falls back for unknown kinds', () => {
    expect(elementalTitle(99)).toBe('Element');
    for (let k = 0; k < ELEMENTAL_NAMES.length; k++) {
      expect(elementalTitle(k)).toBe(elementalShown(ELEMENTAL_NAMES[k] ?? 'Element'));
    }
    expect(ELEMENTAL_NAMES.map((_, k) => elementalTitle(k))).not.toContain('Cleanse');
  });

  it('elementalEffect gives a distinct timed line per buff element and a cleanse line for water', () => {
    const lines = (['fire', 'earth', 'air'] as const).map(elementalEffect);
    expect(new Set(lines).size).toBe(3);
    for (const l of lines) expect(l).toMatch(/^\d+% .* for [\d.]+ s\.$/);
    expect(elementalEffect('water')).toBe('Instantly ends your roots and slows.');
  });

  it('common effect texts have no unfilled placeholders', () => {
    for (const t of Object.values(COMMON_EFFECT)) {
      expect(t).not.toMatch(/undefined|NaN|\[object/);
      expect(t.length).toBeGreaterThan(10);
    }
  });
});
