import { describe, expect, it } from 'vitest';
import * as table from './arcade-cue-table';
import * as cues from './arcade-cues';

describe('arcade-cue-table', () => {
  it('arcade-cues re-exports the same CUES table', () => {
    expect(cues.CUES).toBe(table.CUES);
    expect(Object.keys(table.CUES).length).toBeGreaterThan(50);
  });
});
