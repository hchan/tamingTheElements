import { describe, expect, it } from 'vitest';
import { validateV1, validateV2 } from './schema';
import { newEmptyState, newLadderRecord, LADDER_START_RATING, SAVE_SCHEMA_VERSION } from './v2';
import { newEmptyStateV1 } from './v1';

describe('validateV1', () => {
  it('accepts the v1 empty state and keeps unknown fields (loose objects)', () => {
    const r = validateV1({ ...newEmptyStateV1(), futureField: 'x' });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.futureField).toBe('x');
  });

  it('rejects non-objects and the wrong schemaVersion', () => {
    for (const bad of [null, undefined, 5, 'x', []]) expect(validateV1(bad).ok, String(bad)).toBe(false);
    expect(validateV1({ ...newEmptyStateV1(), schemaVersion: 2 }).ok).toBe(false);
    expect(validateV1({ ...newEmptyStateV1(), schemaVersion: 0 }).ok).toBe(false);
  });

  it('rejects out-of-range garrisonSortOrder (only 1..3 integers)', () => {
    for (const bad of [0, 4, 1.5, -1]) expect(validateV1({ ...newEmptyStateV1(), garrisonSortOrder: bad }).ok, String(bad)).toBe(false);
    for (const good of [1, 2, 3]) expect(validateV1({ ...newEmptyStateV1(), garrisonSortOrder: good }).ok, String(good)).toBe(true);
  });

  it('rejects negative or fractional chapter and non-finite numbers', () => {
    expect(validateV1({ ...newEmptyStateV1(), chapter: -1 }).ok).toBe(false);
    expect(validateV1({ ...newEmptyStateV1(), chapter: 1.5 }).ok).toBe(false);
    expect(validateV1({ ...newEmptyStateV1(), difficulty: Infinity }).ok).toBe(false);
    expect(validateV1({ ...newEmptyStateV1(), savedAt: NaN }).ok).toBe(false);
  });

  it('rejects malformed garrison members and reports issue messages', () => {
    const s = newEmptyStateV1();
    s.garrison = [{ id: 'a', experience: 'lots' as unknown as number, characterName: 'Fiara' }];
    const r = validateV1(s);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.issues.length).toBeGreaterThan(0);
    s.garrison = [{ id: 'a', experience: 3, characterName: 'Fiara' }];
    expect(validateV1(s).ok).toBe(true);
  });
});

describe('validateV2', () => {
  it('accepts the empty state', () => {
    expect(validateV2(newEmptyState()).ok).toBe(true);
  });

  it('rejects a v1 save (needs migration first)', () => {
    expect(validateV2(newEmptyStateV1()).ok).toBe(false);
  });

  it('rejects a missing or malformed ladder', () => {
    const noLadder: Record<string, unknown> = { ...newEmptyState() };
    delete noLadder.ladder;
    expect(validateV2(noLadder).ok).toBe(false);
    for (const key of ['rating', 'wins', 'losses'] as const) {
      expect(validateV2({ ...newEmptyState(), ladder: { ...newLadderRecord(), [key]: -1 } }).ok, `${key} negative`).toBe(false);
      expect(validateV2({ ...newEmptyState(), ladder: { ...newLadderRecord(), [key]: 1.5 } }).ok, `${key} fractional`).toBe(false);
    }
    expect(validateV2({ ...newEmptyState(), ladder: { ...newLadderRecord(), season: 7 } }).ok).toBe(false);
  });

  it('rejects a bad tourClears and inherits v1 field checks', () => {
    expect(validateV2({ ...newEmptyState(), tourClears: -1 }).ok).toBe(false);
    expect(validateV2({ ...newEmptyState(), tourClears: 2.5 }).ok).toBe(false);
    expect(validateV2({ ...newEmptyState(), garrisonSortOrder: 9 }).ok).toBe(false);
  });
});

describe('empty states', () => {
  it('v2 empty state has the current version, start rating and zeroed counters', () => {
    const s = newEmptyState();
    expect(s.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(s.ladder).toEqual({ season: '', rating: LADDER_START_RATING, wins: 0, losses: 0 });
    expect(s.tourClears).toBe(0);
    expect(s.garrison).toEqual([]);
  });

  it('newLadderRecord and newEmptyState return fresh objects', () => {
    expect(newLadderRecord()).not.toBe(newLadderRecord());
    const a = newEmptyState();
    a.garrison.push({ id: 'x', experience: 0, characterName: 'Fiara' });
    expect(newEmptyState().garrison).toEqual([]);
  });

  it('v1 empty state is version 1 with default settings', () => {
    const s = newEmptyStateV1();
    expect(s.schemaVersion).toBe(1);
    expect(s.chapter).toBe(0);
    expect(s.garrisonSortOrder).toBe(1);
  });
});
