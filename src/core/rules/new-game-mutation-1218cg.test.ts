import { describe, expect, it } from 'vitest';
import { LEGACY_CHARACTERS } from '../data/characters';
import { CHARACTER_TEXT } from '../data/text-ids';
import { seedSfc32 } from '../rng/seed';
import { newGame } from './new-game';

// Equivalent mutant: `?? character.id` -> `?? ''` survives because every legacy character has a text entry, so the
// fallback is unreachable (pinned by the first test below).
describe('newGame mutation probes (1218cg)', () => {
  it('every legacy character has a text name, so the id fallback is unreachable', () => {
    for (const c of LEGACY_CHARACTERS) expect(CHARACTER_TEXT.get(c.id)?.name).toBeTruthy();
  });
  it('pins every fixed field of the new save', () => {
    let calls = 0;
    const s = newGame(seedSfc32(3, 'meta'), { now: () => (calls++, 5000) });
    expect(s.schemaVersion).toBe(2);
    expect(s.savedAt).toBe(5000);
    expect(s.chapter).toBe(1);
    expect(s.tourClears).toBe(0);
    expect(s.ladder).toMatchObject({ wins: 0, losses: 0 });
    expect(s.createdTime).toBe(5000);
    expect(s.lastModifiedTime).toBe(5000);
    expect(s.displaySettings).toBe(1.6);
    expect(s.difficulty).toBe(0.66);
    expect(s.garrisonSortOrder).toBe(1);
    // the clock is read once, so every stamp agrees
    expect(calls).toBe(1);
  });
  it('garrison entry has a uuid id, XP 1, a display name from the text table and matching stamps', () => {
    const s = newGame(seedSfc32(11, 'meta'), { now: () => 42 });
    expect(s.garrison).toHaveLength(1);
    const g = s.garrison[0];
    expect(g?.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(g?.experience).toBe(1);
    expect(g?.createdTime).toBe(42);
    expect(g?.lastModifiedTime).toBe(42);
    const names = LEGACY_CHARACTERS.map((c) => CHARACTER_TEXT.get(c.id)?.name ?? c.id);
    expect(names).toContain(g?.characterName);
  });
  it('picks the character first, then the id, from the same meta stream', () => {
    const a = seedSfc32(5, 'meta');
    const expected = a.pick(LEGACY_CHARACTERS);
    const expectedName = CHARACTER_TEXT.get(expected.id)?.name ?? expected.id;
    const s = newGame(seedSfc32(5, 'meta'), { now: () => 1 });
    expect(s.garrison[0]?.characterName).toBe(expectedName);
    const ids = new Set<string>();
    for (let i = 0; i < 10; i++) ids.add(String(newGame(seedSfc32(i, 'meta'), { now: () => 1 }).garrison[0]?.id));
    expect(ids.size).toBe(10);
  });
  it('different clocks give different stamps and nothing else changes', () => {
    const a = newGame(seedSfc32(9, 'meta'), { now: () => 1 });
    const b = newGame(seedSfc32(9, 'meta'), { now: () => 2 });
    expect(b.savedAt).toBe(2);
    expect(b.garrison[0]?.id).toBe(a.garrison[0]?.id);
    expect(b.garrison[0]?.characterName).toBe(a.garrison[0]?.characterName);
  });
});
