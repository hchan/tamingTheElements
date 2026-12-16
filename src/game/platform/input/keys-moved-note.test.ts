import { describe, expect, it } from 'vitest';
import { DEFAULT_BINDINGS, type Bindings } from './bindings';
import { FIRST_RUN_FLAG, KEYS_MOVED_KEY, decideKeysMovedNote, dismissKeysMovedNote, keysMovedNoteDue, keysMovedText } from './keys-moved-note';

function memStore(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe('decideKeysMovedNote', () => {
  it('marks pending when the saved bindings have no _v marker', () => {
    const s = memStore();
    decideKeysMovedNote({ slot3: ['Digit3'] }, s);
    expect(s.m.get(KEYS_MOVED_KEY)).toBe('pending');
    expect(keysMovedNoteDue(s)).toBe(true);
  });
  it('marks pending for a player who has played before, even with versioned bindings', () => {
    const s = memStore({ [FIRST_RUN_FLAG]: '1' });
    decideKeysMovedNote({ _v: 2 }, s);
    expect(s.m.get(KEYS_MOVED_KEY)).toBe('pending');
  });
  it('marks no for a new player (no bindings, versioned, array or non-object)', () => {
    for (const raw of [undefined, null, { _v: 2 }, [], 'x']) {
      const s = memStore();
      decideKeysMovedNote(raw, s);
      expect(s.m.get(KEYS_MOVED_KEY)).toBe('no');
      expect(keysMovedNoteDue(s)).toBe(false);
    }
  });
  it('changes nothing once decided', () => {
    const s = memStore({ [KEYS_MOVED_KEY]: 'no' });
    decideKeysMovedNote({ slot3: ['Digit3'] }, s);
    expect(s.m.get(KEYS_MOVED_KEY)).toBe('no');
  });
  it('survives a missing or throwing store', () => {
    expect(() => { decideKeysMovedNote({}, undefined); }).not.toThrow();
    const bad = {
      getItem: (): string | null => {
        throw new Error('denied');
      },
      setItem: (): void => {
        throw new Error('denied');
      },
    };
    expect(() => { decideKeysMovedNote({}, bad); }).not.toThrow();
    expect(keysMovedNoteDue(bad)).toBe(false);
  });
});

describe('dismissKeysMovedNote', () => {
  it('moves pending to done only', () => {
    const s = memStore({ [KEYS_MOVED_KEY]: 'pending' });
    dismissKeysMovedNote(s);
    expect(s.m.get(KEYS_MOVED_KEY)).toBe('done');
    expect(keysMovedNoteDue(s)).toBe(false);
    const n = memStore({ [KEYS_MOVED_KEY]: 'no' });
    dismissKeysMovedNote(n);
    expect(n.m.get(KEYS_MOVED_KEY)).toBe('no');
  });
});

describe('keysMovedText', () => {
  it('lists the moved actions with their keys under the default bindings', () => {
    const t = keysMovedText(DEFAULT_BINDINGS);
    expect(t.startsWith('The number keys moved: ')).toBe(true);
    expect(t.endsWith('.')).toBe(true);
    expect(t).toContain('Trap 3, Weather 4, Super 5');
  });
  it('skips actions without a key', () => {
    const b: Bindings = { ...DEFAULT_BINDINGS, trap: [], super: [] };
    const t = keysMovedText(b);
    expect(t).not.toMatch(/Trap|Super/);
    expect(t.length).toBeLessThan(keysMovedText(DEFAULT_BINDINGS).length);
  });
});

describe('mutation probe gaps', () => {
  it('only the flag value 1 counts as played before', () => {
    const s = memStore({ [FIRST_RUN_FLAG]: '0' });
    decideKeysMovedNote(undefined, s);
    expect(s.m.get(KEYS_MOVED_KEY)).toBe('no');
  });
  it('names slot3 Tag, and skips an unbound action', () => {
    const b: Bindings = { ...DEFAULT_BINDINGS, trap: [] };
    const t = keysMovedText(b);
    expect(t).toContain('Tag 9, Tag 2 0');
    expect(t).not.toMatch(/, ,|: ,/);
    expect(t).not.toContain('slot3');
  });
});
