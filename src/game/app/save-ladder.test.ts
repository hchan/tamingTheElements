import { describe, expect, it } from 'vitest';
import { newLadderRecord, type LadderRecordV2 } from '@core/menu-index';
import { newRecord, RATING_START, type LadderRecord } from './rating-elo';

describe('save ladder record matches rating-elo', () => {
  it('start rating is shared and the shapes are mutually assignable', () => {
    expect(newLadderRecord().rating).toBe(RATING_START);
    const fromSave: LadderRecord = newLadderRecord();
    const toSave: LadderRecordV2 = newRecord('2026-S4');
    expect(fromSave.wins + toSave.wins).toBe(0);
  });
});
