import { CcKind } from '@core/index';
import { describe, expect, it } from 'vitest';
import { CC_CUES, CUES } from './arcade-cues';

describe('CC_CUES', () => {
  it('has one cue per crowd-control kind (daze, ice, down, silence)', () => {
    expect(CC_CUES).toHaveLength(4);
  });

  it('maps each CcKind to its cue (lookup is CC_CUES[cc - 1])', () => {
    expect(CC_CUES[CcKind.daze - 1]).toBe('ccDaze');
    expect(CC_CUES[CcKind.iced - 1]).toBe('ccIce');
    expect(CC_CUES[CcKind.downed - 1]).toBe('ccDown');
    expect(CC_CUES[CcKind.silenced - 1]).toBe('ccSilence');
  });

  it('names only cues that exist in CUES', () => {
    for (const name of CC_CUES) expect(CUES).toHaveProperty(name);
  });

  it('has no duplicates', () => {
    expect(new Set(CC_CUES).size).toBe(CC_CUES.length);
  });
});
