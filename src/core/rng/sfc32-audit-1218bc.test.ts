import { describe, expect, it } from 'vitest';
import { Sfc32 } from './sfc32';

describe('Sfc32 audit 1218bc', () => {
  it('matches hand-computed outputs and state for state [0,0,0,1]', () => {
    const r = new Sfc32([0, 0, 0, 1]);
    expect([r.nextU32(), r.nextU32(), r.nextU32()]).toEqual([1, 2, 12]);
    expect(Array.from(r.saveState())).toEqual([9, 18874386, 4195340, 4]);
  });

  it('int reduces by the high bits and rejects out-of-range n', () => {
    const mk = (): Sfc32 => new Sfc32([0xffffffff, 0, 0, 0]);
    expect(mk().int(4)).toBe(3);
    expect(mk().int(1)).toBe(0);
    expect(mk().int(2097152)).toBe(2097151);
    for (const bad of [0, -1, 1.5, 2097153]) expect(() => mk().int(bad)).toThrow(RangeError);
  });

  it('chance and pick use the float and int draws', () => {
    expect(new Sfc32([0, 0, 0, 1]).chance(0)).toBe(false);
    expect(new Sfc32([0, 0, 0, 1]).chance(1)).toBe(true);
    expect(new Sfc32([0xffffffff, 0, 0, 0]).chance(0.99)).toBe(false);
    expect(new Sfc32([0, 0, 0, 1]).chance(1 / 4294967296)).toBe(false);
    expect(new Sfc32([0xffffffff, 0, 0, 0]).pick(['a', 'b', 'c', 'd'])).toBe('d');
    expect(() => new Sfc32([0, 0, 0, 1]).pick([])).toThrow(RangeError);
  });

  it('save/load round-trips and validates length', () => {
    const r = new Sfc32([5, 6, 7, 8]);
    r.nextU32();
    const s = r.saveState();
    const next = r.nextU32();
    const q = new Sfc32([1, 2, 3, 4]);
    q.loadState(s);
    expect(q.nextU32()).toBe(next);
    expect(() => { q.loadState([1, 2, 3]); }).toThrow(RangeError);
    expect(() => new Sfc32([1, 2, 3, 4, 5])).toThrow(RangeError);
  });
});
