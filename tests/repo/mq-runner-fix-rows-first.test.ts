import { describe, expect, it } from 'vitest';
import { nextRow } from '../../tools/ci/mq-runner-pure';

describe('nextRow runs --fix rows first', () => {
  const rows = ['a\tsa', 'b\tsb', 'c\tsc\t--fix', 'd\tsd\t--fix'];
  it('picks the first fix row ahead of earlier non-fix rows when not frozen', () => {
    expect(nextRow(rows, false)).toBe('c\tsc\t--fix');
  });
  it('picks the first fix row when frozen', () => {
    expect(nextRow(rows, true)).toBe('c\tsc\t--fix');
  });
  it('without a fix row: head when not frozen, nothing when frozen', () => {
    expect(nextRow(['a\tsa', 'b\tsb'], false)).toBe('a\tsa');
    expect(nextRow(['a\tsa', 'b\tsb'], true)).toBeUndefined();
  });
});
