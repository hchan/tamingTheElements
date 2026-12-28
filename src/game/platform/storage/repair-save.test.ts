import { describe, expect, it } from 'vitest';
import { newEmptyState } from '@core/index';
import { SAVE_LIMITS, migrate, newEmptyStateV1, type SaveV2 } from '@core/menu-index';
import { repairNotice, repairSave, type SaveRepair } from './repair-save';

const hero = (id: string, characterName = 'Fiara', experience = 5): Record<string, unknown> => ({ id, characterName, experience });

const played: SaveV2 = {
  ...newEmptyState(),
  savedAt: 40,
  chapter: 3,
  difficulty: 0.85,
  displaySettings: 1.4,
  garrison: [
    { id: 'a', characterName: 'Fiara', experience: 20 },
    { id: 'b', characterName: 'Treenoc', experience: 7 },
  ],
  keyBindings: { dash: ['KeyQ'] },
  ladder: { season: '2026-S4', rating: 1623, wins: 5, losses: 2 },
  tourClears: 2,
};

/** Repairs, and checks what every repair must hold: the input untouched and a result that `migrate` accepts. */
function repaired(raw: unknown): SaveRepair {
  const before = structuredClone(raw);
  const r = repairSave(raw);
  expect(raw).toEqual(before);
  if (!r) throw new Error('not repaired');
  expect(migrate(r.save).ok).toBe(true);
  return r;
}

describe('repairSave: settings', () => {
  it.each([
    ['displaySettings', 9, 'display size'],
    ['displaySettings', 'huge', 'display size'],
    ['difficulty', Number.NaN, 'difficulty'],
    ['difficulty', undefined, 'difficulty'],
    ['garrisonSortOrder', 7.5, 'Garrison sort order'],
    ['keyBindings', 'none', 'key bindings'],
  ])('resets only %s = %s and keeps all progress', (key, bad, label) => {
    const r = repaired({ ...played, [key]: bad });
    const fresh: Record<string, unknown> = { ...newEmptyState() };
    const expected: Record<string, unknown> = { ...played, [key]: fresh[key] };
    if (key === 'keyBindings') delete expected.keyBindings;
    expect(r.save).toEqual(expected);
    expect(r.reset).toEqual([label]);
    expect(r.progressLost).toBe(false);
  });

  it('drops only the action with too many keys', () => {
    const codes = Array.from({ length: SAVE_LIMITS.keyBindingCodesMax + 1 }, (_, i) => `Key${String(i)}`);
    const r = repaired({ ...played, keyBindings: { dash: ['KeyQ'], melee: codes } });
    expect(r.save.keyBindings).toEqual({ dash: ['KeyQ'] });
    expect(r.reset).toEqual(['some key bindings']);
  });

  it('drops all key bindings when there are too many actions', () => {
    const count = SAVE_LIMITS.keyBindingActionsMax + 1;
    const many = Object.fromEntries(Array.from({ length: count }, (_, i) => [`a${String(i)}`, []]));
    const r = repaired({ ...played, keyBindings: many });
    expect(r.save.keyBindings).toBeUndefined();
  });

  it('puts bad bookkeeping times right without a word, and keeps the game completed', () => {
    const r = repaired({ ...played, createdTime: 'then', completeTime: 'then', savedAt: null });
    expect(r.save).toEqual({ ...played, savedAt: 0, completeTime: 0 });
    expect(r.reset).toEqual([]);
    expect(r.progressLost).toBe(false);
    expect('completeTime' in repaired({ ...played, completeTime: null }).save).toBe(false);
  });
});

describe('repairSave: progress', () => {
  it('drops just the bad garrison members', () => {
    const r = repaired({ ...played, garrison: [hero('a'), hero('b', 'Nobody'), 7, hero('c', 'Treenoc')] });
    expect(r.save.garrison).toEqual([hero('a'), hero('c', 'Treenoc')]);
    expect(r.reset).toEqual(['2 heroes in your Garrison']);
    expect(r.progressLost).toBe(true);
    expect(r.save.chapter).toBe(3);
    expect(r.save.ladder).toEqual(played.ladder);
  });

  it('keeps a hero whose experience is bad, at no experience', () => {
    const r = repaired({ ...played, garrison: [hero('a', 'Fiara', -1)] });
    expect(r.save.garrison).toEqual([hero('a', 'Fiara', 0)]);
    expect(r.reset).toEqual(['the experience of 1 hero']);
    expect(r.progressLost).toBe(true);
  });

  it('keeps a hero whose id or times are bad, and says nothing', () => {
    const r = repaired({ ...played, garrison: [{ ...hero('a'), id: 3, createdTime: 'x' }] });
    expect(r.save.garrison).toEqual([hero('restored-0')]);
    expect(r.reset).toEqual([]);
    expect(r.progressLost).toBe(false);
  });

  it('cuts a too long garrison to the limit', () => {
    const long = Array.from({ length: SAVE_LIMITS.garrisonMax + 3 }, (_, i) => hero(String(i)));
    const r = repaired({ ...played, garrison: long });
    expect(r.save.garrison).toEqual(long.slice(0, SAVE_LIMITS.garrisonMax));
    expect(r.reset).toEqual(['3 heroes in your Garrison']);
  });

  it('keeps the good parts of the online rating', () => {
    const r = repaired({ ...played, ladder: { ...played.ladder, losses: -4 } });
    expect(r.save.ladder).toEqual({ ...played.ladder, losses: 0 });
    expect(r.reset).toEqual(['online rating']);
    expect(repaired({ ...played, ladder: 'x' }).save.ladder).toEqual(newEmptyState().ladder);
  });

  it('repairs several kinds of damage at once and keeps unknown keys', () => {
    const r = repaired({ ...played, futureField: { n: 1 }, chapter: 99, tourClears: -1, displaySettings: 0 });
    expect(r.save).toMatchObject({ futureField: { n: 1 }, chapter: 0, tourClears: 0, difficulty: 0.85 });
    expect(r.save.garrison).toEqual(played.garrison);
    expect(r.reset).toEqual(['display size', 'chapter', 'World Tour clear count']);
  });

  it('empties a garrison that is not a list when the chapter is still good', () => {
    const r = repaired({ ...played, garrison: 'gone' });
    expect(r.save).toMatchObject({ chapter: 3, garrison: [] });
    expect(r.reset).toEqual(['Garrison']);
  });
});

describe('repairSave: older saves', () => {
  it('repairs a version 1 save', () => {
    const r = repaired({ ...newEmptyStateV1(), chapter: 2, difficulty: 50, garrison: [hero('a')] });
    expect(r.save).toMatchObject({ schemaVersion: 2, chapter: 2, garrison: [hero('a')] });
    expect(r.reset).toEqual(['difficulty']);
  });

  it('reads the text values of the oldest saves as core does, resetting only what core rejects', () => {
    const r = repaired({ chapter: '3', difficulty: '0.85', garrison: [hero('a'), hero('b', 'Nobody')] });
    expect(r.save).toMatchObject({ chapter: 3, difficulty: 0.85, garrison: [hero('a')] });
    expect(r.reset).toEqual(['1 hero in your Garrison']);
  });
});

describe('repairSave: what it leaves alone', () => {
  it.each([
    ['text', 'garbage'],
    ['a number', 7],
    ['a list', [1]],
    ['null', null],
    ['a good save', played],
    ['a newer save', { ...played, schemaVersion: 3, difficulty: 50 }],
    ['an unreadable version', { ...played, schemaVersion: 'two' }],
    ['a record holding nothing of the game', { schemaVersion: 2, garrison: 'x' }],
  ])('returns undefined for %s', (_name, raw) => {
    expect(repairSave(raw)).toBeUndefined();
  });

  it('never throws', () => {
    const hostile = Object.defineProperty({}, 'schemaVersion', {
      enumerable: true,
      get: () => {
        throw new Error('no');
      },
    });
    expect(repairSave(hostile)).toBeUndefined();
  });
});

describe('repairNotice', () => {
  it('is one sentence naming what was reset, and silent when nothing the player sees was', () => {
    expect(repairNotice(['difficulty', 'key bindings'])).toBe(
      'Part of your save was damaged, so only this was reset and the rest was kept: difficulty, key bindings.',
    );
    expect(repairNotice([])).toBeUndefined();
  });
});
