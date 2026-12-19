import { describe, expect, it } from 'vitest';
import { batchCheck } from './batch-check';
import { BATCH_AHEAD_SLACK } from './limits';

const mk = (ack: number, firstTick: number, n: number) => ({ ack, firstTick, inputs: new Array<unknown>(n).fill(0) });

describe('batchCheck boundaries', () => {
  it('accepts a plausible header', () => {
    expect(batchCheck(mk(5, 3, 2), 5, 3, 10)).toBeUndefined();
  });
  it('ack equal to sentUpTo is fine, one more is batch-ack', () => {
    expect(batchCheck(mk(7, 0, 0), 7, 0, 0)).toBeUndefined();
    expect(batchCheck(mk(8, 0, 0), 7, 0, 0)).toBe('batch-ack');
  });
  it('firstTick equal to remoteNeeded is fine, one more is batch-first', () => {
    expect(batchCheck(mk(0, 4, 0), 0, 4, 100)).toBeUndefined();
    expect(batchCheck(mk(0, 5, 0), 0, 4, 100)).toBe('batch-first');
  });
  it('end exactly at localLength + slack is fine, one more is batch-ahead', () => {
    expect(batchCheck(mk(0, 0, 10 + BATCH_AHEAD_SLACK), 0, 0, 10)).toBeUndefined();
    expect(batchCheck(mk(0, 0, 11 + BATCH_AHEAD_SLACK), 0, 0, 10)).toBe('batch-ahead');
  });
  it('firstTick contributes to the ahead end', () => {
    expect(batchCheck(mk(0, 3, BATCH_AHEAD_SLACK), 0, 3, 3)).toBeUndefined();
    expect(batchCheck(mk(0, 3, 1 + BATCH_AHEAD_SLACK), 0, 3, 3)).toBe('batch-ahead');
  });
  it('ack wins over first and ahead; first wins over ahead', () => {
    expect(batchCheck(mk(9, 99, 999), 0, 0, 0)).toBe('batch-ack');
    expect(batchCheck(mk(0, 99, 999), 0, 0, 0)).toBe('batch-first');
  });
});
