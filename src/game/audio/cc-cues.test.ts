import { describe, expect, it } from 'vitest';
import { CC_CUES, CUES } from './arcade-cues';

describe('CC_CUES', () => {
  it('has one cue per crowd-control kind (daze, ice, down, silence)', () => {
    expect(CC_CUES).toHaveLength(4);
  });

  it('names only cues that exist in CUES', () => {
    for (const name of CC_CUES) expect(CUES).toHaveProperty(name);
  });

  it('has no duplicates', () => {
    expect(new Set(CC_CUES).size).toBe(CC_CUES.length);
  });
});
