import { describe, expect, it } from 'vitest';
import { ComboTracker, comboText } from './training-combo';

describe('training combo readout', () => {
  it('text before and after a combo', () => {
    expect(comboText(undefined)).toBe('Combo: none');
    expect(comboText({ hits: 1, damage: 4.4 })).toBe('Combo: 1 hit, 4 damage');
    expect(comboText({ hits: 3, damage: 20.6 })).toBe('Combo: 3 hits, 21 damage');
  });

  it('follows a live combo and re-reports it once when it ends', () => {
    const t = new ComboTracker();
    expect(t.update(0, 0)).toBeUndefined();
    expect(t.update(1, 5)).toEqual({ hits: 1, damage: 5 });
    expect(t.update(1, 5)).toBeUndefined();
    expect(t.update(2, 9)).toEqual({ hits: 2, damage: 9 });
    expect(t.update(0, 0)).toEqual({ hits: 2, damage: 9 });
    expect(t.update(0, 0)).toBeUndefined();
  });
});
