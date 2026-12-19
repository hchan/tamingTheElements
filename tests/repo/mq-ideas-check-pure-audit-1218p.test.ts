import { describe, expect, it } from 'vitest';
import { EXIT_IDEAS_CHECK, IDEAS_TESTS, ideasCheck, ideasOnly } from '../../tools/ci/mq-ideas-check-pure';

describe('mq-ideas-check-pure audit', () => {
  it('ideasOnly: needs files, all under ideas/ prefix', () => {
    expect(ideasOnly([])).toBe(false);
    expect(ideasOnly(['ideas/a.md', 'ideas/b/c.md'])).toBe(true);
    expect(ideasOnly(['ideas/a.md', 'src/x.ts'])).toBe(false);
    expect(ideasOnly(['notideas/a.md'])).toBe(false);
    expect(ideasOnly(['ideas'])).toBe(false);
  });

  it('ideasCheck: skips without runner or for non-idea diffs, never runs', () => {
    let calls = 0;
    const run = (): number => { calls += 1; return 1; };
    expect(ideasCheck('b', ['ideas/a.md'], undefined, () => undefined)).toBe(0);
    expect(ideasCheck('b', ['src/a.ts'], run, () => undefined)).toBe(0);
    expect(ideasCheck('b', [], run, () => undefined)).toBe(0);
    expect(calls).toBe(0);
  });

  it('ideasCheck: green runner passes a copy of the tests and logs nothing', () => {
    const logs: string[] = [];
    let got: string[] = [];
    const rc = ideasCheck('b', ['ideas/a.md'], (t) => { got = t; return 0; }, (l) => logs.push(l));
    expect(rc).toBe(0);
    expect(got).toEqual([...IDEAS_TESTS]);
    expect(got).not.toBe(IDEAS_TESTS);
    expect(logs).toEqual([]);
  });

  it('ideasCheck: red runner returns 67 and logs the exact refusal', () => {
    const logs: string[] = [];
    const rc = ideasCheck('wt-x', ['ideas/a.md'], () => 3, (l) => logs.push(l));
    expect(rc).toBe(67);
    expect(EXIT_IDEAS_CHECK).toBe(67);
    expect(logs).toEqual([
      'refused wt-x: idea-only branch fails tests/repo/ideas-queue.test.ts + tests/repo/ideas-links.test.ts + tests/repo/e2e-idea-paths.test.ts (rc 3)',
    ]);
  });
});
