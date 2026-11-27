import { describe, expect, it } from 'vitest';
import { buildGateSummary, failingFiles } from '../../tools/ci/gate-pure';

describe('gate summary', () => {
  it('parses failing vitest files, deduped', () => {
    const tail = ' FAIL  tests/repo/a.test.ts > x > y\n FAIL  tests/core/b.test.ts\n FAIL  tests/repo/a.test.ts > z\nnoise';
    expect(failingFiles(tail)).toEqual(['tests/repo/a.test.ts', 'tests/core/b.test.ts']);
  });
  it('builds per-step ok/fail with seconds and failing files', () => {
    const s = buildGateSummary({
      results: [{ name: 'lint', sec: 1.5, code: 0 }, { name: 'test', sec: 20, code: 1 }],
      tails: { test: ' FAIL  tests/repo/a.test.ts > t', lint: ' FAIL  tests/ignored.test.ts' },
      totalSec: 21, head: 'abc', finishedAt: '2026-01-01T00:00:00.000Z',
    });
    expect(s.pass).toBe(false);
    expect(s.steps).toEqual([
      { name: 'lint', ok: true, sec: 1.5, failingFiles: [] },
      { name: 'test', ok: false, sec: 20, failingFiles: ['tests/repo/a.test.ts'] },
    ]);
    expect(buildGateSummary({ results: [{ name: 'lint', sec: 1, code: 0 }], totalSec: 1, head: '', finishedAt: '' }).pass).toBe(true);
  });
});
