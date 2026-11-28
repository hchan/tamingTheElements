import { describe, expect, it } from 'vitest';
import { checkDisplayName, DISPLAY_NAME_KEY, ensureDisplayName, loadDisplayName, NAME_MAX, randomDisplayName, saveDisplayName } from './display-name';
import { rot13 } from '../net/ws/chat-filter';
import words from '../net/ws/chat-words.json';

const mem = (init?: string) => {
  const data = new Map<string, string>();
  if (init !== undefined) data.set(DISPLAY_NAME_KEY, init);
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};

describe('display name filter', () => {
  it('accepts plain names and tidies spaces', () => {
    expect(checkDisplayName('  Ember   Fox ')).toEqual({ ok: true, name: 'Ember Fox' });
  });
  it('rejects length and characters', () => {
    expect(checkDisplayName('a')).toEqual({ ok: false, reason: 'short' });
    expect(checkDisplayName('x'.repeat(NAME_MAX + 1))).toEqual({ ok: false, reason: 'long' });
    expect(checkDisplayName('a<b>')).toEqual({ ok: false, reason: 'chars' });
  });
  it('rejects a wordlist hit, including leet folding', () => {
    const w = rot13(words[0] as string);
    expect(checkDisplayName(w)).toEqual({ ok: false, reason: 'rude' });
    expect(checkDisplayName(`${w.toUpperCase()} Fan`)).toEqual({ ok: false, reason: 'rude' });
  });
  it('default names pass the filter', () => {
    for (let i = 0; i < 64; i++) expect(checkDisplayName(randomDisplayName((n) => (i * 7 + n) % n)).ok).toBe(true);
  });
});

describe('display name storage', () => {
  it('ensure creates, saves and then reuses', () => {
    const s = mem();
    const a = ensureDisplayName(s, () => 1);
    expect(s.data.get(DISPLAY_NAME_KEY)).toBe(a);
    expect(ensureDisplayName(s, () => 3)).toBe(a);
  });
  it('ignores a bad stored value and never throws', () => {
    expect(loadDisplayName(mem('<script>'))).toBeNull();
    expect(loadDisplayName({ getItem: () => { throw new Error('x'); }, setItem: () => undefined })).toBeNull();
    expect(saveDisplayName({ getItem: () => null, setItem: () => { throw new Error('q'); } }, 'Okay Name')).toMatchObject({ ok: true, saved: false });
  });
});
