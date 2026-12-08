import { describe, expect, it } from 'vitest';
import { fullRunIncomplete } from '../../tools/ci/nightly-fix-logic-judge';
import { parseResults } from '../../tools/ci/nightly-status';

/** Minimal Playwright JSON: `passed` passing specs plus optional stats. */
const run = (passed: number, stats?: Record<string, unknown>): unknown => ({
  ...(stats ? { stats } : {}),
  suites: [{ file: 'a.spec.ts', specs: Array.from({ length: passed }, (_, i) => ({ title: `t${String(i)}`, tests: [{ status: 'expected' }] })) }],
});
const judge = (post: unknown, pre: unknown): string => fullRunIncomplete(post, parseResults(post), pre);

describe('fullRunIncomplete', () => {
  it('reports fewer specs than the pre-fix nightly', () => {
    expect(judge(run(8), run(10))).toBe('8 specs ran, the pre-fix nightly had 10');
  });
  it('counts failed and flaky specs as ran', () => {
    const post = { suites: [{ file: 'a.spec.ts', specs: [{ title: 'f', tests: [{ status: 'unexpected' }] }, { title: 'k', tests: [{ status: 'flaky' }] }] }] };
    expect(judge(post, run(2))).toBe('');
    expect(judge(post, run(3))).toBe('2 specs ran, the pre-fix nightly had 3');
  });
  it('reports an interrupted run', () => {
    expect(judge(run(10, { interrupted: 1 }), run(10))).toBe('the run was interrupted');
  });
  it('reports a rise in skipped tests', () => {
    expect(judge(run(10, { skipped: 5 }), run(10, { skipped: 2 }))).toBe('skipped tests rose from 2 to 5');
  });
  it('is empty for equal or more specs with the same or fewer skips', () => {
    expect(judge(run(10, { skipped: 2 }), run(10, { skipped: 2 }))).toBe('');
    expect(judge(run(12, { skipped: 1 }), run(10, { skipped: 2 }))).toBe('');
  });
  it('checks spec count before interrupted, and interrupted before skipped', () => {
    expect(judge(run(1, { interrupted: 1, skipped: 9 }), run(2))).toContain('specs ran');
    expect(judge(run(2, { interrupted: 1, skipped: 9 }), run(2))).toBe('the run was interrupted');
  });
  it('treats null or garbage pre and post as zeros', () => {
    expect(judge(null, null)).toBe('');
    expect(judge(undefined, 'garbage')).toBe('');
    expect(judge(run(1, { skipped: 'x', interrupted: 'y' }), 42)).toBe('');
    expect(judge(run(1, { skipped: 1 }), null)).toBe('skipped tests rose from 0 to 1');
  });
});

/** Playwright JSON with `n` passing specs in each named file. */
const files = (spec: Record<string, number>): unknown => ({
  suites: Object.entries(spec).map(([file, n]) => ({ file, specs: Array.from({ length: n }, (_, i) => ({ title: `t${String(i)}`, tests: [{ status: 'expected' }] })) })),
});
const sub = (post: unknown, pre: unknown, subset: string[]): string => fullRunIncomplete(post, parseResults(post), pre, subset);

describe('fullRunIncomplete with a file subset (important set)', () => {
  const pre = files({ 'a.spec.ts': 3, 'b.spec.ts': 2, 'c.spec.ts': 5 });
  it('an important-set run with fewer total specs than the full nightly is not incomplete', () => {
    expect(sub(files({ 'a.spec.ts': 3, 'b.spec.ts': 2 }), pre, ['tests/e2e/a.spec.ts', 'tests/e2e/b.spec.ts'])).toBe('');
  });
  it('an important-set run missing one important file is incomplete', () => {
    expect(sub(files({ 'a.spec.ts': 3 }), pre, ['tests/e2e/a.spec.ts', 'tests/e2e/b.spec.ts'])).toContain('2 covered files');
  });
  it('full mode (no subset) is unchanged: the smaller run is incomplete', () => {
    expect(judge(files({ 'a.spec.ts': 3, 'b.spec.ts': 2 }), pre)).toContain('5 specs ran, the pre-fix nightly had 10');
  });
});
