import { describe, expect, it } from 'vitest';
import { newEmptyState } from '@core/index';
import { objectivesView } from './objectives';

describe('objectivesView empty state', () => {
  it('shows the single "No objectives at this time." line for chapter 1 with an empty garrison', () => {
    const v = objectivesView({ ...newEmptyState(), chapter: 1, garrison: [] });
    expect(v.lines).toEqual(['No objectives at this time.']);
    expect(v.canAdvance).toBe(false);
  });
});
