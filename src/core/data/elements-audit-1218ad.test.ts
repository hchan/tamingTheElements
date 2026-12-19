import { describe, expect, it } from 'vitest';
import { BEATS, ELEMENTS, elementRelation } from './elements';

describe('elements audit', () => {
  it('cycle beats table is exact', () => {
    expect(BEATS).toEqual({ water: 'fire', earth: 'water', air: 'earth', fire: 'air' });
    expect([...ELEMENTS]).toEqual(['fire', 'air', 'earth', 'water', 'void']);
  });
  it('adv and dis are mirrored for every cycle edge', () => {
    expect(elementRelation('water', 'fire')).toBe('adv');
    expect(elementRelation('fire', 'water')).toBe('dis');
    expect(elementRelation('earth', 'water')).toBe('adv');
    expect(elementRelation('water', 'earth')).toBe('dis');
    expect(elementRelation('air', 'earth')).toBe('adv');
    expect(elementRelation('earth', 'air')).toBe('dis');
    expect(elementRelation('fire', 'air')).toBe('adv');
    expect(elementRelation('air', 'fire')).toBe('dis');
  });
  it('same, opposite and void pairs are neutral', () => {
    for (const e of ELEMENTS) expect(elementRelation(e, e)).toBe('neutral');
    expect(elementRelation('fire', 'earth')).toBe('neutral');
    expect(elementRelation('water', 'air')).toBe('neutral');
    for (const e of ELEMENTS) {
      expect(elementRelation('void', e)).toBe('neutral');
      expect(elementRelation(e, 'void')).toBe('neutral');
    }
  });
});
