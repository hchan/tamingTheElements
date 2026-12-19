import { describe, expect, it } from 'vitest';
import { batchCheck } from './batch-check';
import { BATCH_AHEAD_SLACK } from './limits';
import { checkOptions, newSessionStats } from './session-types';

describe('newSessionStats', () => {
  it('returns all-zero counters', () => {
    const s = newSessionStats();
    for (const v of Object.values(s)) expect(v).toBe(0);
    expect(Object.keys(s).length).toBeGreaterThan(10);
  });

  it('returns a fresh object each call', () => {
    const a = newSessionStats();
    a.updates = 5;
    expect(newSessionStats().updates).toBe(0);
  });
});

describe('checkOptions', () => {
  it('accepts valid options', () => {
    // boundary and typical values are accepted
    expect(() => { checkOptions(1, 0, 0, 1); }).not.toThrow();
    expect(() => { checkOptions(4, 8, 3, 50); }).not.toThrow();
    // non-integers and negatives are rejected with the exact message
    expect(() => { checkOptions(1.5, 0, 0, 1); }).toThrow(new RangeError('batchEvery must be an integer >= 1'));
    expect(() => { checkOptions(1, 0, -1, 1); }).toThrow(new RangeError('inputDelay must be an integer >= 0'));
  });

  it('rejects each invalid option with its own message, in order', () => {
    expect(() => { checkOptions(0, 0, 0, 1); }).toThrow(/batchEvery/);
    expect(() => { checkOptions(1, -1, 0, 1); }).toThrow(/rollbackWindow/);
    expect(() => { checkOptions(1, 0, 1.5, 1); }).toThrow(/inputDelay/);
    expect(() => { checkOptions(1, 0, 0, 0); }).toThrow(/hashInterval/);
    expect(() => { checkOptions(0, -1, -1, 0); }).toThrow(/batchEvery/);
  });
});

describe('batchCheck', () => {
  const ok = { ack: 5, firstTick: 10, inputs: [1, 2, 3] };

  it('accepts a plausible header', () => {
    expect(batchCheck(ok, 5, 10, 20)).toBeUndefined();
  });

  it('flags ack beyond what was sent', () => {
    expect(batchCheck({ ...ok, ack: 6 }, 5, 10, 20)).toBe('batch-ack');
  });

  it('flags a gap before firstTick, and batches too far ahead', () => {
    expect(batchCheck({ ...ok, firstTick: 11 }, 5, 10, 20)).toBe('batch-first');
    const far = { ack: 0, firstTick: 0, inputs: new Array<number>(BATCH_AHEAD_SLACK + 1).fill(0) };
    expect(batchCheck(far, 0, 0, 0)).toBe('batch-ahead');
    expect(batchCheck({ ...far, inputs: far.inputs.slice(1) }, 0, 0, 0)).toBeUndefined();
  });
});
