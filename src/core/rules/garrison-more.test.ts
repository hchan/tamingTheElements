import { describe, expect, it } from 'vitest';
import { compareStrings } from '../math/compare';
import { seedSfc32 } from '../rng/seed';
import { metaIdSource, sortGarrison } from './garrison';
import type { GarrisonEntry } from './garrison';

const e = (id: string, experience: number, characterName: string): GarrisonEntry => ({
  id,
  experience,
  characterName,
  createdTime: 0,
  lastModifiedTime: 0,
});

describe('metaIdSource nibble coverage', () => {
  const src = metaIdSource(seedSfc32(7, 'meta'));
  const ids: string[] = [];
  for (let i = 0; i < 400; i++) ids.push(src.next());

  it('variant nibble (index 19) takes all of 8, 9, a, b', () => {
    const seen = new Set(ids.map((s) => s.charAt(19)));
    expect([...seen].sort(compareStrings)).toEqual(['8', '9', 'a', 'b']);
  });
  it('ordinary nibbles reach every hex digit including f', () => {
    const seen = new Set<string>();
    for (const s of ids) for (const i of [0, 1, 2, 3, 24, 30, 35]) seen.add(s.charAt(i));
    expect([...seen].sort(compareStrings).join('')).toBe('0123456789abcdef');
  });
});

describe('sortGarrison unknown characters', () => {
  it('order 3 sorts an unknown name (void element) after known elements', () => {
    const g = [e('u', 5, 'Zzz Unknown'), e('p', 5, 'Pax'), e('w', 5, 'Morblass'), e('d', 5, 'Dummy')];
    // earth (Pax) < water (Morblass) < void: Dummy and Zzz tie on element then name asc.
    expect(sortGarrison(g, 3).map((x) => x.id).join('')).toBe('pwdu');
  });
});
