import { describe, expect, it } from 'vitest';
import { migrate } from '../migrate';
import { validateV2 } from '../schema';
import { newEmptyStateV1 } from '../v1';
import { LADDER_START_RATING, SAVE_SCHEMA_VERSION, newEmptyState, newLadderRecord } from '../v2';
import { migrateV1ToV2 } from './v1-to-v2';

const oldSave = (): Record<string, unknown> => ({
  ...newEmptyStateV1(),
  chapter: 3,
  keyBindings: { dash: ['KeyQ'] },
  futureField: 7,
});

describe('save v1 to v2', () => {
  it('the live schema version is 2', () => {
    expect(SAVE_SCHEMA_VERSION).toBe(2);
    expect(newEmptyState().schemaVersion).toBe(2);
  });

  it('defaults: start rating, empty season, no wins or losses, zero tour clears', () => {
    expect(newLadderRecord()).toEqual({ season: '', rating: LADDER_START_RATING, wins: 0, losses: 0 });
    expect(LADDER_START_RATING).toBe(1500);
    expect(newEmptyState()).toMatchObject({ ladder: newLadderRecord(), tourClears: 0 });
  });

  it('migrate() upgrades a stored v1 save, keeping every old field', () => {
    const r = migrate(oldSave());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value).toEqual({ ...oldSave(), schemaVersion: 2, ladder: newLadderRecord(), tourClears: 0 });
    expect(validateV2(r.value).ok).toBe(true);
  });

  it('migrateV1ToV2 is pure and does not touch its input', () => {
    const input = newEmptyStateV1();
    migrateV1ToV2(input);
    expect(input.schemaVersion).toBe(1);
    expect('ladder' in input).toBe(false);
  });

  it('round trips a v2 save with a played ladder through JSON', () => {
    const played = { ...newEmptyState(), ladder: { season: '2026-S4', rating: 1623, wins: 5, losses: 2 }, tourClears: 3 };
    const r = migrate(JSON.parse(JSON.stringify(played)) as unknown);
    expect(r).toEqual({ ok: true, value: played });
  });

  it('rejects a v2 save with a bad ladder or counter', () => {
    expect(migrate({ ...newEmptyState(), tourClears: -1 }).ok).toBe(false);
    expect(migrate({ ...newEmptyState(), ladder: { season: '', rating: 'x', wins: 0, losses: 0 } }).ok).toBe(false);
    expect(migrate({ ...newEmptyState(), ladder: undefined }).ok).toBe(false);
  });

  it('a v0 save also lands on v2 with the defaults', () => {
    const r = migrate({ chapter: 2 });
    expect(r.ok && r.value).toMatchObject({ schemaVersion: 2, tourClears: 0, ladder: newLadderRecord() });
  });
});
