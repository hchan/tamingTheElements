import { describe, expect, it } from 'vitest';
import { parseGaps, parseLevel, superTiming } from '../../tools/sim/super-timing';

describe('tools/sim/super-timing', () => {
  it('a point-blank super lands and the damage marks are monotonic', () => {
    const r = superTiming('fiara', 'rokcore', 0);
    expect(r.first).toBeGreaterThanOrEqual(0);
    expect(r.hits).toBeGreaterThan(0);
    expect(r.by20).toBeLessThanOrEqual(r.by30);
    expect(r.by30).toBeLessThanOrEqual(r.by60);
    expect(r.by60).toBeLessThanOrEqual(r.by90);
    expect(r.by90).toBeLessThanOrEqual(r.total);
    expect(r.total).toBeLessThanOrEqual(100);
  });

  it('a huge gap never connects', () => {
    const r = superTiming('fiara', 'rokcore', 2000);
    expect(r.first).toBe(-1);
    expect(r.total).toBe(0);
  });
});

describe('super-timing strict flag parsing', () => {
  it.each(['x', '', '0x2', '1e0', '-1', '0', '6', '1.5', ' 2'])('rejects --level %j', (v) => {
    expect(() => parseLevel(v)).toThrow(/--level/);
  });
  it('accepts a valid level (1..5, the AI range)', () => {
    expect(parseLevel('1')).toBe(1);
    expect(parseLevel('5')).toBe(5);
  });
  it.each(['1,,2', '1,a', ',', '', '1,-2', '1,'])('rejects --gaps %j', (v) => {
    expect(() => parseGaps(v)).toThrow(/--gaps/);
  });
  it('accepts valid gaps', () => {
    expect(parseGaps('1,2')).toEqual([1, 2]);
    expect(parseGaps('0,150,300,500')).toEqual([0, 150, 300, 500]);
  });
});
