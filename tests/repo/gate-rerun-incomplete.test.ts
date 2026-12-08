import { describe, expect, it } from 'vitest';
import { isIncompleteResult } from '../../tools/ci/gate-rerun';

const fails = (n: number): string =>
  Array.from({ length: n }, (_, i) => ` FAIL  tests/core/a${String(i)}.test.ts > suite > case`).join('\n');

describe('isIncompleteResult', () => {
  it('is true for a crash marker', () => {
    expect(isIncompleteResult('Unhandled Rejection: boom\n' + fails(1))).toBe(true);
  });
  it('is true when the summary counts more failures than FAIL lines', () => {
    expect(isIncompleteResult(`${fails(2)}\n Tests  3 failed | 10 passed (13)`)).toBe(true);
  });
  it('is false when FAIL lines match the summary count', () => {
    expect(isIncompleteResult(`${fails(3)}\n Tests  3 failed | 10 passed (13)`)).toBe(false);
  });
  it('is false without a summary line', () => {
    expect(isIncompleteResult(fails(2))).toBe(false);
  });
  it('strips ANSI colour before matching a crash', () => {
    expect(isIncompleteResult('\u001b[31mUnhandled\u001b[39m \u001b[31mError\u001b[39m')).toBe(true);
    expect(isIncompleteResult('\u001b[31mUnhandled Error\u001b[39m: x')).toBe(true);
  });
});
