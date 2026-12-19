import { describe, expect, it } from 'vitest';
import { batchCheck } from './batch-check';

const mk = (ack: number, firstTick: number, n: number) => ({ ack, firstTick, inputs: new Array<number>(n).fill(0) });

describe('batchCheck audit 1218w', () => {
  it('boundaries are inclusive-plausible', () => {
    expect(batchCheck(mk(5, 3, 2), 5, 3, 0)).toBeUndefined();
    expect(batchCheck(mk(6, 0, 0), 5, 9, 99)).toBe('batch-ack');
    expect(batchCheck(mk(0, 4, 0), 9, 3, 99)).toBe('batch-first');
    expect(batchCheck(mk(0, 0, 3), 9, 9, 3 - 64)).toBeUndefined();
    expect(batchCheck(mk(0, 0, 4), 9, 9, 3 - 64)).toBe('batch-ahead');
    expect(batchCheck(mk(0, 10, 5), 9, 10, 10)).toBeUndefined();
  });
  it('ack check takes priority over first and ahead', () => {
    expect(batchCheck(mk(7, 50, 500), 5, 3, 0)).toBe('batch-ack');
    expect(batchCheck(mk(0, 50, 500), 5, 3, 0)).toBe('batch-first');
  });
});
