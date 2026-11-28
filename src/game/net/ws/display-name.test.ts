import { describe, expect, it } from 'vitest';
import { rot13 } from './chat-filter';
import { loadName, NAME_MAX, NAME_STORAGE_KEY, normaliseName, saveName, validateName, type NameStorage } from './display-name';

const mem = (init: Record<string, string> = {}): NameStorage & { m: Map<string, string> } => {
  const m = new Map(Object.entries(init));
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};

describe('display-name', () => {
  it('normalises whitespace', () => {
    expect(normaliseName('  Fire \t Fox ')).toBe('Fire Fox');
  });
  it('accepts good names', () => {
    expect(validateName(' Ember_Fox ')).toEqual({ ok: true, name: 'Ember_Fox' });
    expect(validateName('Ünal 7')).toEqual({ ok: true, name: 'Ünal 7' });
  });
  it('enforces length', () => {
    expect(validateName('   ')).toEqual({ ok: false, problem: 'empty' });
    expect(validateName('a')).toEqual({ ok: false, problem: 'tooShort' });
    expect(validateName('a'.repeat(NAME_MAX)).ok).toBe(true);
    expect(validateName('a'.repeat(NAME_MAX + 1))).toEqual({ ok: false, problem: 'tooLong' });
  });
  it('enforces charset', () => {
    for (const bad of ['a<b>', 'x😀y', '-ab', 'ab_', 'a__b', 'a@b']) {
      expect(validateName(bad)).toEqual({ ok: false, problem: 'badChars' });
    }
  });
  it('rejects what the chat filter masks (ROT13 in source)', () => {
    const w = rot13('shpx');
    expect(validateName(w)).toEqual({ ok: false, problem: 'rude' });
    expect(validateName(`Big ${w}`)).toEqual({ ok: false, problem: 'rude' });
    expect(validateName('Scunthorpe').ok).toBe(true);
  });
  it('saves, loads and ignores invalid stored values', () => {
    const s = mem();
    expect(loadName(s)).toBeNull();
    expect(saveName(s, '  Aqua  Ace ')).toEqual({ ok: true, name: 'Aqua Ace' });
    expect(s.m.get(NAME_STORAGE_KEY)).toBe('Aqua Ace');
    expect(loadName(s)).toBe('Aqua Ace');
    expect(loadName(mem({ [NAME_STORAGE_KEY]: 'a' }))).toBeNull();
  });
  it('does not persist rejected names and survives storage errors', () => {
    const s = mem();
    expect(saveName(s, 'x').ok).toBe(false);
    expect(s.m.size).toBe(0);
    const bad: NameStorage = {
      getItem: () => {
        throw new Error('no');
      },
      setItem: () => {
        throw new Error('no');
      },
    };
    expect(saveName(bad, 'Okay Name').ok).toBe(true);
    expect(loadName(bad)).toBeNull();
  });
});
