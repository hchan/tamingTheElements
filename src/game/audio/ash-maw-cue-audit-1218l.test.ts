import { describe, expect, it } from 'vitest';
import { MAW_BITE, MAW_OWNER, MAW_PLACED, MAW_PLANT, MAW_TRIGGERED, mawCueOf } from './ash-maw-cue';

const hero = (id: number) => (id === 1 ? 'sindarosa' : 'other');

describe('ash-maw-cue audit 1218l', () => {
  it('pins constants and layer counts', () => {
    expect([MAW_OWNER, MAW_PLACED, MAW_TRIGGERED]).toEqual(['sindarosa', 70, 72]);
    expect(MAW_PLANT).toHaveLength(2);
    expect(MAW_BITE).toHaveLength(3);
  });
  it('selects plant, bite, or nothing by kind, trap, reason, owner and flag', () => {
    const e = (o: Record<string, number>) => ({ kind: 70, sourceId: 1, trap: 3, ...o });
    expect(mawCueOf(e({}), hero, true)).toBe(MAW_PLANT);
    expect(mawCueOf(e({ kind: 72, reason: 0 }), hero, true)).toBe(MAW_BITE);
    expect(mawCueOf(e({ kind: 72, reason: 1 }), hero, true)).toBeUndefined();
    expect(mawCueOf(e({ kind: 72 }), hero, true)).toBeUndefined();
    expect(mawCueOf(e({ kind: 71 }), hero, true)).toBeUndefined();
    expect(mawCueOf(e({}), hero, false)).toBeUndefined();
    expect(mawCueOf(e({ trap: 2 }), hero, true)).toBeUndefined();
    expect(mawCueOf(e({ sourceId: 2 }), hero, true)).toBeUndefined();
    expect(mawCueOf(e({ kind: 72, reason: 0, trap: 2 }), hero, true)).toBeUndefined();
  });
});
