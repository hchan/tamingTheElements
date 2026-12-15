import { describe, expect, it } from 'vitest';
import { paramDiffKeys } from '../../tools/sim/balance';

describe('paramDiffKeys', () => {
  it('is empty for equal params', () => {
    expect(paramDiffKeys({ a: 1, b: { c: 2 } }, { b: { c: 2 }, a: 1 })).toEqual([]);
    expect(paramDiffKeys({}, {})).toEqual([]);
  });
  it('reports keys added on either side', () => {
    expect(paramDiffKeys({ a: 1 }, { a: 1, z: 2 })).toEqual(['z']);
  });
  it('reports removed keys', () => {
    expect(paramDiffKeys({ a: 1, b: 2 }, { a: 1 })).toEqual(['b']);
  });
  it('reports a nested difference under its top-level key, sorted', () => {
    expect(paramDiffKeys({ z: { n: 1 }, a: 1, m: 3 }, { z: { n: 2 }, a: 2, m: 3 })).toEqual(['a', 'z']);
  });
});
