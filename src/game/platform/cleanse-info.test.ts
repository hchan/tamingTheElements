import { describe, expect, it } from 'vitest';
import { CLEANSE_COOLDOWN, elementalShown } from './cleanse-info';

describe('cleanse-info', () => {
  it('shows water\'s elemental Cleanse as Tidecall', () => {
    expect(elementalShown('Cleanse')).toBe('Tidecall');
  });

  it('passes other names through unchanged, case-sensitively', () => {
    expect(elementalShown('Fireball')).toBe('Fireball');
    expect(elementalShown('cleanse')).toBe('cleanse');
    expect(elementalShown('')).toBe('');
  });

  it('keeps the cooldown copy at 10 s of 50 Hz ticks', () => {
    expect(CLEANSE_COOLDOWN).toBe(500);
  });
});
