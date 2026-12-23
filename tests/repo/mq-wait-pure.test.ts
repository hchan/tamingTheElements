import { describe, expect, it } from 'vitest';
import { findResult } from '../../tools/ci/mq-wait-pure';

describe('findResult on real runner lines', () => {
  it('matches a line with a markers field', () => {
    expect(findResult('mq: b rc=0 markers=0\n', 'b')?.rc).toBe(0);
  });
  it('matches a line with red and why fields', () => {
    expect(findResult('mq: b rc=21 markers=0 red=x why: y\n', 'b')?.rc).toBe(21);
  });
  it('still matches a bare rc line', () => {
    expect(findResult('mq: b rc=3', 'b')?.rc).toBe(3);
  });
  it('returns the newest result for a requeued branch', () => {
    expect(findResult('mq: b rc=21 markers=0\nmq: other rc=1\nmq: b rc=0 markers=0\n', 'b')?.rc).toBe(0);
  });
  it('does not match a branch with a shared prefix', () => {
    expect(findResult('mq: b2 rc=0 markers=0\nmq: ab rc=0 markers=0\n', 'b')).toBeUndefined();
  });
  it('does not match rc digits glued to letters', () => {
    expect(findResult('mq: b rc=0x\n', 'b')).toBeUndefined();
  });
});
