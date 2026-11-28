import { describe, expect, it } from 'vitest';
import { formatTable, tally } from '../../tools/ci/e2e-flake';

const spec = (file: string, title: string, statuses: string[]) => ({
  title,
  file,
  tests: [{ results: statuses.map((status) => ({ status })) }],
});

describe('e2e-flake tally', () => {
  const report = {
    suites: [
      {
        specs: [spec('a.spec.ts', 'one', ['passed', 'failed', 'passed', 'skipped'])],
        suites: [{ specs: [spec('b.spec.ts', 'two', ['timedOut', 'passed'])] }],
      },
    ],
  };

  it('counts pass/fail per spec, ignores skipped, walks nested suites', () => {
    expect(tally(report)).toEqual([
      { name: 'a.spec.ts: one', pass: 2, fail: 1 },
      { name: 'b.spec.ts: two', pass: 1, fail: 1 },
    ]);
  });

  it('merges repeated specs under the same name', () => {
    const rows = tally({ suites: [{ specs: [spec('a.ts', 't', ['passed']), spec('a.ts', 't', ['failed'])] }] });
    expect(rows).toEqual([{ name: 'a.ts: t', pass: 1, fail: 1 }]);
  });

  it('formatTable marks flaky rows and handles zero runs', () => {
    const out = formatTable([
      { name: 'x', pass: 3, fail: 0 },
      { name: 'y', pass: 1, fail: 1 },
      { name: 'z', pass: 0, fail: 0 },
    ]).split('\n');
    expect(out[0]).toBe('ok    3/3 100%  x');
    expect(out[1]).toBe('FLAKY 1/2  50%  y');
    expect(out[2]).toContain('0/0  n/a  z');
  });
});
