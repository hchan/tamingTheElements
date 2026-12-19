import { describe, expect, it } from 'vitest';
import { MAX_FAILING, failingTests, formatFailing } from '../../tools/ci/gate-failing-tests';

const esc = String.fromCharCode(27);
const LOG = [
  ' ✓ tests/core/ok.test.ts (3 tests) 5ms',
  ' FAIL  tests/core/a.test.ts > sim > ticks twice',
  ' FAIL  |dom| tests/dom/b.test.ts > menu > opens',
  ' FAIL  tests/repo/c.test.ts',
  'AssertionError: expected 1 to be 2',
  ' FAIL  tests/core/a.test.ts > sim > ticks twice',
  ' Test Files  3 failed | 40 passed',
].join('\n');

describe('failingTests', () => {
  it('lists failing files and titles, deduplicated', () => {
    expect(failingTests(LOG)).toEqual([
      { file: 'tests/core/a.test.ts', title: 'sim > ticks twice' },
      { file: 'tests/dom/b.test.ts', title: 'menu > opens' },
      { file: 'tests/repo/c.test.ts' },
    ]);
    expect(formatFailing(failingTests(LOG))[2]).toBe('tests/repo/c.test.ts');
  });
  it('returns nothing for a log with no FAIL', () => {
    expect(failingTests('all good\n Test Files  4 passed')).toEqual([]);
  });
  it('strips ANSI colour', () => {
    const log = ` ${esc}[41m${esc}[1m FAIL ${esc}[22m${esc}[49m  tests/core/x.test.ts > a > b\n`;
    expect(failingTests(log)).toEqual([{ file: 'tests/core/x.test.ts', title: 'a > b' }]);
  });
  it('caps at MAX_FAILING', () => {
    const log = Array.from({ length: 25 }, (_, i) => ` FAIL  tests/f${String(i)}.test.ts > t`).join('\n');
    expect(failingTests(log)).toHaveLength(MAX_FAILING);
  });
});
