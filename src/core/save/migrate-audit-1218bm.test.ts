import { describe, expect, it } from 'vitest';
import { migrate } from './migrate';
import { newEmptyState } from './v2';

const v1 = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  schemaVersion: 1,
  savedAt: 5,
  chapter: 2,
  garrisonSortOrder: 2,
  difficulty: 1,
  displaySettings: 1.5,
  garrison: [{ id: 'a', experience: 7, characterName: 'Pax' }],
  extraKey: 'kept',
  ...over,
});
const issuesOf = (r: ReturnType<typeof migrate>): string[] => (!r.ok && r.error.kind === 'invalid' ? r.error.issues : []);

describe('migrate audit', () => {
  it('anything that is not a record becomes a fresh empty state', () => {
    for (const raw of [null, undefined, 3, 'save', true]) {
      expect(migrate(raw)).toEqual({ ok: true, value: newEmptyState() });
    }
    expect((migrate(null) as { value: unknown }).value).not.toBe((migrate(null) as { value: unknown }).value);
  });

  it('only a finite number above the current version is a future version', () => {
    expect(migrate({ schemaVersion: 3 })).toEqual({ ok: false, error: { kind: 'future-version', version: 3 } });
    expect(migrate({ schemaVersion: 2.5 })).toEqual({ ok: false, error: { kind: 'future-version', version: 2.5 } });
    for (const schemaVersion of [Infinity, NaN, '3', 0]) {
      const r = migrate({ schemaVersion });
      expect(!r.ok && r.error.kind).toBe('invalid');
    }
  });

  it('upgrades a v1 save to v2 with default ladder, keeping every other field, and rejects a bad v1', () => {
    const r = migrate(v1());
    expect(r).toEqual({
      ok: true,
      value: {
        ...v1(),
        schemaVersion: 2,
        ladder: { season: '', rating: 1500, wins: 0, losses: 0 },
        tourClears: 0,
      },
    });
    const bad = migrate(v1({ chapter: -1 }));
    expect(bad.ok).toBe(false);
    expect(issuesOf(bad).length).toBeGreaterThan(0);
  });

  it('a v2 save passes through unchanged, while schema or semantic faults are invalid with issues', () => {
    const v2 = { ...v1({ schemaVersion: 2 }), ladder: { season: '2026-S1', rating: 1600, wins: 3, losses: 1 }, tourClears: 2 };
    expect(migrate(v2)).toEqual({ ok: true, value: v2 });
    expect(issuesOf(migrate({ ...v2, tourClears: -1 })).length).toBeGreaterThan(0);
    const unknown = migrate({ ...v2, garrison: [{ id: 'z', experience: 1, characterName: 'Nobody' }] });
    expect(issuesOf(unknown).join(' ')).toMatch(/unknown character/);
    const outOfRange = migrate(v1({ chapter: 6 }));
    expect(issuesOf(outOfRange).join(' ')).toMatch(/chapter 6/);
  });
});
