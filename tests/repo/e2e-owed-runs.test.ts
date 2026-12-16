import { describe, expect, it } from 'vitest';
import { formatOwedRuns, parseOwedRuns } from '../../tools/ci/e2e-owed-runs';

describe('e2e owed runs collector', () => {
  it('extracts the e2e command of an owed idea and dedupes', () => {
    const body = 'Why owed: lane starved.\n`corepack pnpm e2e -- tests/e2e/a.spec.ts --repeat-each 5`\n`corepack pnpm e2e -- tests/e2e/a.spec.ts --repeat-each 5`';
    expect(parseOwedRuns('x', body)).toEqual([
      { slug: 'x', command: 'corepack pnpm e2e -- tests/e2e/a.spec.ts --repeat-each 5', spec: 'tests/e2e/a.spec.ts' },
    ]);
  });
  it('stops the spec at a closing backtick or semicolon', () => {
    const body = 'Owed: `corepack pnpm e2e -- tests/e2e/a11y.spec.ts`; copy the e2e ran on line.';
    expect(parseOwedRuns('x', body)).toEqual([
      { slug: 'x', command: 'corepack pnpm e2e -- tests/e2e/a11y.spec.ts', spec: 'tests/e2e/a11y.spec.ts' },
    ]);
  });
  it('ignores ideas that are not owed', () => {
    expect(parseOwedRuns('plain', '`corepack pnpm e2e -- tests/e2e/a.spec.ts`')).toEqual([]);
  });
  it('formats none and a list', () => {
    expect(formatOwedRuns([])).toBe('e2e owed runs: none');
    expect(formatOwedRuns([{ slug: 's', command: 'c', spec: 'p' }])).toBe('e2e owed runs: 1\n- s: c');
  });
});
