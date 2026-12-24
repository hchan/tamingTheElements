import { describe, expect, it } from 'vitest';
import { CLEANSE_COOLDOWN, barForMagic, elementalShown } from './cleanse-info';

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

describe('cleanse-info with the withMagic flag', () => {
  it('shows water\'s elemental as Freeze and leaves other names alone', () => {
    expect(elementalShown('Cleanse', true)).toBe('Freeze');
    expect(elementalShown('Ember', true)).toBe('Ember');
  });

  it('renames only the bar\'s elemental, and returns the same bar with magic off or with no elemental', () => {
    const bar = { tick: 1, elemental: { name: 'Cleanse', readyTick: 9 } };
    expect(barForMagic(bar, false)).toBe(bar);
    expect(barForMagic(bar, true)).toEqual({ tick: 1, elemental: { name: 'Freeze', readyTick: 9 } });
    expect(bar.elemental.name).toBe('Cleanse');
    const none = { tick: 1, elemental: undefined };
    expect(barForMagic(none, true)).toBe(none);
  });
});
