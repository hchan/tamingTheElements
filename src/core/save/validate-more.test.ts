import { describe, expect, it } from 'vitest';
import { SAVE_LIMITS, checkSave, isKnownCharacterId, isKnownCharacterName, nameToSlug } from './validate';
import { newEmptyState, type SaveV2 } from './v2';

const member = (characterName: string, experience = 5) => ({ id: 'a', characterName, experience });
const save = (over: Partial<SaveV2> = {}): SaveV2 => ({ ...newEmptyState(), ...over });
const issues = (s: SaveV2): string[] => {
  const r = checkSave(s);
  return r.ok ? [] : r.issues;
};

describe('checkSave boundaries', () => {
  it('accepts values exactly on each limit', () => {
    expect(checkSave(save({ chapter: 0 })).ok).toBe(true);
    expect(checkSave(save({ chapter: SAVE_LIMITS.chapterMax })).ok).toBe(true);
    expect(checkSave(save({ difficulty: SAVE_LIMITS.difficultyMin })).ok).toBe(true);
    expect(checkSave(save({ difficulty: SAVE_LIMITS.difficultyMax })).ok).toBe(true);
    expect(checkSave(save({ displaySettings: SAVE_LIMITS.displayMin })).ok).toBe(true);
    expect(checkSave(save({ displaySettings: SAVE_LIMITS.displayMax })).ok).toBe(true);
    expect(checkSave(save({ garrison: [member('Curomo', 0)] })).ok).toBe(true);
    expect(checkSave(save({ garrison: [member('Curomo', SAVE_LIMITS.experienceMax)] })).ok).toBe(true);
  });

  it('rejects values just outside each limit with a named message', () => {
    expect(issues(save({ chapter: -1 }))).toEqual(['chapter -1 is outside 0 to 5']);
    expect(issues(save({ chapter: 6 }))).toEqual(['chapter 6 is outside 0 to 5']);
    expect(issues(save({ difficulty: 0.05 }))).toEqual(['difficulty 0.05 is outside 0.1 to 3']);
    expect(issues(save({ difficulty: 3.5 }))).toEqual(['difficulty 3.5 is outside 0.1 to 3']);
    expect(issues(save({ displaySettings: 0.9 }))).toEqual(['displaySettings 0.9 is outside 1 to 2']);
    expect(issues(save({ displaySettings: 2.1 }))).toEqual(['displaySettings 2.1 is outside 1 to 2']);
  });

  it('rejects NaN in every range field', () => {
    expect(issues(save({ chapter: NaN })).length).toBe(1);
    expect(issues(save({ difficulty: NaN })).length).toBe(1);
    expect(issues(save({ displaySettings: NaN })).length).toBe(1);
    expect(issues(save({ garrison: [member('Curomo', NaN)] }))).toEqual(['garrison member 0 has an invalid experience value']);
  });

  it('reports every failing field together', () => {
    expect(issues(save({ chapter: 9, difficulty: 9, displaySettings: 9 })).length).toBe(3);
  });
});

describe('checkSave garrison', () => {
  it('accepts a garrison of exactly garrisonMax and rejects one more with the count message', () => {
    const mk = (n: number) => Array.from({ length: n }, () => member('Curomo'));
    expect(checkSave(save({ garrison: mk(SAVE_LIMITS.garrisonMax) })).ok).toBe(true);
    const n = SAVE_LIMITS.garrisonMax + 1;
    expect(issues(save({ garrison: mk(n) }))).toEqual([`garrison has ${String(n)} members (limit ${String(SAVE_LIMITS.garrisonMax)})`]);
  });

  it('names the failing member index for each problem', () => {
    const s = save({ garrison: [member('Curomo'), member('Bogus Mage'), member('Curomo', -1), member('Nope', -1)] });
    expect(issues(s)).toEqual([
      'garrison member 1 is an unknown character',
      'garrison member 2 has an invalid experience value',
      'garrison member 3 is an unknown character',
      'garrison member 3 has an invalid experience value',
    ]);
  });

  it('rejects experience one past the maximum', () => {
    expect(issues(save({ garrison: [member('Curomo', SAVE_LIMITS.experienceMax + 1)] })).length).toBe(1);
  });
});

describe('checkSave keyBindings', () => {
  const kb = (v: unknown): SaveV2 => ({ ...save(), keyBindings: v }) as unknown as SaveV2;
  const codes = (n: number): string[] => Array.from({ length: n }, (_, i) => `Key${String(i)}`);
  const actions = (n: number, c = 1): Record<string, string[]> => {
    const o: Record<string, string[]> = {};
    for (let i = 0; i < n; i++) o[`a${String(i)}`] = codes(c);
    return o;
  };

  it('accepts absent and limit-sized bindings', () => {
    expect(checkSave(save()).ok).toBe(true);
    expect(checkSave(kb(actions(SAVE_LIMITS.keyBindingActionsMax, SAVE_LIMITS.keyBindingCodesMax))).ok).toBe(true);
    expect(checkSave(kb({})).ok).toBe(true);
  });

  it('rejects non-object bindings', () => {
    for (const v of [null, [], [1], 'x', 5, true]) expect(issues(kb(v))).toEqual(['keyBindings is not an object']);
  });

  it('rejects one action too many and one code too many', () => {
    expect(issues(kb(actions(SAVE_LIMITS.keyBindingActionsMax + 1)))).toEqual(['keyBindings has too many actions']);
    expect(issues(kb({ jump: codes(SAVE_LIMITS.keyBindingCodesMax + 1) }))).toEqual(['keyBindings has too many keys']);
  });

  it('ignores non-array code values', () => {
    expect(checkSave(kb({ jump: 'KeyW', fire: { length: 99 } })).ok).toBe(true);
  });
});

describe('checkSave result shape and caps', () => {
  it('caps the issue list at 20', () => {
    const garrison = Array.from({ length: 30 }, () => member('Bogus'));
    expect(issues(save({ garrison })).length).toBe(20);
  });

  it('returns exactly { ok: true } when clean', () => {
    expect(checkSave(save())).toEqual({ ok: true });
  });
});

describe('name helpers', () => {
  it('slugs every space, not only the first, and lowercases', () => {
    expect(nameToSlug('A B C')).toBe('a-b-c');
    expect(nameToSlug('ABC')).toBe('abc');
    expect(nameToSlug('')).toBe('');
  });
  it('treats names case-insensitively but ids strictly', () => {
    expect(isKnownCharacterName('ETERNAL VOID')).toBe(true);
    expect(isKnownCharacterId('Eternal-Void')).toBe(false);
    expect(isKnownCharacterId('eternal-void')).toBe(true);
    expect(isKnownCharacterName('eternal void ')).toBe(false);
  });
});
