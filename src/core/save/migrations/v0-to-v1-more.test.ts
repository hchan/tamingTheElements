import { describe, expect, it } from 'vitest';
import { DIFFICULTY, DISPLAY_SCALE, GARRISON_SORT_ORDER } from '../../data/settings';
import { newEmptyStateV1 } from '../v1';
import { migrateV0ToV1 } from './v0-to-v1';

describe('migrateV0ToV1 numeric coercion', () => {
  it('keeps chapter 0 and a large chapter, and trims numeric strings', () => {
    expect(migrateV0ToV1({ chapter: 0 }).chapter).toBe(0);
    expect(migrateV0ToV1({ chapter: '0' }).chapter).toBe(0);
    expect(migrateV0ToV1({ chapter: 5 }).chapter).toBe(5);
    expect(migrateV0ToV1({ chapter: ' 4 ' }).chapter).toBe(4);
    expect(migrateV0ToV1({ chapter: 7 }).chapter).toBe(7);
  });

  it('falls back to chapter 0 for blank, boolean, null, array and non-numeric values', () => {
    for (const bad of ['', '   ', true, null, [3], 'abc', NaN, Infinity, 2.5, -2]) {
      expect(migrateV0ToV1({ chapter: bad }).chapter).toBe(0);
    }
  });

  it('keeps every allowed setting value verbatim as number or string', () => {
    for (const d of Object.values(DIFFICULTY)) {
      expect(migrateV0ToV1({ difficulty: d }).difficulty).toBe(d);
      expect(migrateV0ToV1({ difficulty: String(d) }).difficulty).toBe(d);
    }
    for (const d of Object.values(DISPLAY_SCALE)) expect(migrateV0ToV1({ displaySettings: d }).displaySettings).toBe(d);
    for (const d of Object.values(GARRISON_SORT_ORDER)) expect(migrateV0ToV1({ garrisonSortOrder: d }).garrisonSortOrder).toBe(d);
  });

  it('uses each setting default for blank strings, null and off-list numbers', () => {
    const e = newEmptyStateV1();
    const out = migrateV0ToV1({ difficulty: ' ', displaySettings: null, garrisonSortOrder: 0 });
    expect(out.difficulty).toBe(e.difficulty);
    expect(out.displaySettings).toBe(e.displaySettings);
    expect(out.garrisonSortOrder).toBe(e.garrisonSortOrder);
    expect(migrateV0ToV1({ garrisonSortOrder: 4 }).garrisonSortOrder).toBe(e.garrisonSortOrder);
    expect(migrateV0ToV1({ displaySettings: 1.2 }).displaySettings).toBe(e.displaySettings);
  });
});

describe('migrateV0ToV1 times', () => {
  it('keeps all three times including zero, and parses numeric strings', () => {
    const out = migrateV0ToV1({ createdTime: 0, lastModifiedTime: '5', completeTime: 9 });
    expect(out).toMatchObject({ createdTime: 0, lastModifiedTime: 5, completeTime: 9, savedAt: 5 });
  });

  it('drops blank, infinite and non-numeric times without creating keys', () => {
    const out = migrateV0ToV1({ createdTime: ' ', lastModifiedTime: Infinity, completeTime: true });
    expect('createdTime' in out).toBe(false);
    expect('lastModifiedTime' in out).toBe(false);
    expect('completeTime' in out).toBe(false);
    expect(out.savedAt).toBe(0);
  });

  it('keeps member times and drops unusable member times', () => {
    const out = migrateV0ToV1({
      garrison: [{ id: 'a', experience: 1, characterName: 'X', createdTime: '3', lastModifiedTime: 0 }, { id: 'b', createdTime: ' ', lastModifiedTime: 'q' }],
    });
    expect(out.garrison[0]).toEqual({ id: 'a', experience: 1, characterName: 'X', createdTime: 3, lastModifiedTime: 0 });
    expect(out.garrison[1]).toEqual({ id: 'b', experience: 0, characterName: '' });
  });
});

describe('migrateV0ToV1 garrison members', () => {
  it('coerces ids and names from numbers and booleans, blanks everything else', () => {
    const out = migrateV0ToV1({
      garrison: [
        { id: 7, characterName: true },
        { id: false, characterName: 0 },
        { id: {}, characterName: null },
        { id: ['x'], characterName: undefined },
      ],
    });
    expect(out.garrison.map((g) => [g.id, g.characterName])).toEqual([
      ['7', 'true'],
      ['false', '0'],
      ['', ''],
      ['', ''],
    ]);
  });

  it('keeps positive experience and parses strings; non-finite and negative become 0', () => {
    const xp = (e: unknown): number | undefined => migrateV0ToV1({ garrison: [{ experience: e }] }).garrison[0]?.experience;
    expect(xp(12)).toBe(12);
    expect(xp('12')).toBe(12);
    expect(xp(0)).toBe(0);
    expect(xp(2.5)).toBe(2.5);
    expect(xp(-1)).toBe(0);
    expect(xp(Infinity)).toBe(0);
    expect(xp(-Infinity)).toBe(0);
    expect(xp(' ')).toBe(0);
    expect(xp(true)).toBe(0);
    expect(xp(undefined)).toBe(0);
  });

  it('keeps order and drops only non-record entries', () => {
    const out = migrateV0ToV1({ garrison: [{ id: 'a' }, undefined, { id: 'b' }, 3, { id: 'c' }] });
    expect(out.garrison.map((g) => g.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('migrateV0ToV1 passthrough', () => {
  it('always stamps schemaVersion 1 over any incoming value and keeps extras', () => {
    const out = migrateV0ToV1({ schemaVersion: 9, savedAt: 123, reduceMotion: true, highContrast: false });
    expect(out.schemaVersion).toBe(1);
    expect(out.savedAt).toBe(0);
    expect(out.reduceMotion).toBe(true);
    expect(out.highContrast).toBe(false);
  });
});
