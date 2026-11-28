import { describe, expect, it } from 'vitest';
import { batchCheck } from './batch-check';
import { BATCH_AHEAD_SLACK } from './limits';

const pkt = (ack: number, firstTick: number, n: number) => ({ ack, firstTick, inputs: new Array<unknown>(n).fill(0) });

describe('batchCheck', () => {
  it('accepts a plausible header', () => {
    expect(batchCheck(pkt(5, 10, 4), 5, 10, 20)).toBeUndefined();
  });
  it('flags an ack beyond what we sent', () => {
    expect(batchCheck(pkt(6, 10, 1), 5, 10, 20)).toBe('batch-ack');
  });
  it('flags a first tick beyond what we still need', () => {
    expect(batchCheck(pkt(5, 11, 1), 5, 10, 20)).toBe('batch-first');
  });
  it('flags a batch reaching too far past our local inputs, with the boundary allowed', () => {
    expect(batchCheck(pkt(0, 0, 20 + BATCH_AHEAD_SLACK), 0, 0, 20)).toBeUndefined();
    expect(batchCheck(pkt(0, 0, 21 + BATCH_AHEAD_SLACK), 0, 0, 20)).toBe('batch-ahead');
  });
  it('reports ack before first and ahead when several apply', () => {
    expect(batchCheck(pkt(9, 99, 999), 0, 0, 0)).toBe('batch-ack');
    expect(batchCheck(pkt(0, 99, 999), 0, 0, 0)).toBe('batch-first');
  });
});
