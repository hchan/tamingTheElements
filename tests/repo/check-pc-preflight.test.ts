import { describe, expect, it } from 'vitest';
import { runCheckPc, type CheckDeps } from '../../tools/ci/check-pc';
import { firstFailingTest, preflightTests, runPreflight } from '../../tools/ci/check-pc-preflight';
import type { GateQueue } from '../../tools/ci/pc-gate';

describe('check:pc preflight', () => {
  it('picks the ideas guards, plus e2e-page-errors only when tests/e2e changed', () => {
    const list = (): string[] => ['ideas-priority.test.ts', 'ideas-folders.ts', 'other.test.ts'];
    const all = (): boolean => true;
    const base = preflightTests(['src/a.ts'], list, all);
    expect(base).toContain('tests/repo/ideas-priority.test.ts');
    expect(base).toContain('tests/repo/done-bug-ideas-name-a-test.test.ts');
    expect(base).toContain('tests/repo/docs-claims-batch-10-1218.test.ts');
    expect(base).not.toContain('tests/repo/ideas-folders.ts');
    expect(base).not.toContain('tests/repo/e2e-page-errors.test.ts');
    expect(preflightTests(['tests/e2e/x.spec.ts'], list, all)).toContain('tests/repo/e2e-page-errors.test.ts');
  });

  it('parses the first failing test from vitest output', () => {
    expect(firstFailingTest(' FAIL  |repo| tests/repo/ideas-done-added.test.ts > done ideas > has added\nx')).toBe('tests/repo/ideas-done-added.test.ts > done ideas > has added');
    expect(firstFailingTest('all good')).toBeNull();
  });

  it('a red preflight makes check:pc refuse to submit', async () => {
    let submitted = 0;
    const queue: GateQueue = {
      ready: () => Promise.resolve(true),
      submit: () => { submitted++; return Promise.resolve('raw'); },
      poll: () => Promise.resolve(0),
      fetch: () => Promise.resolve(),
      cancel: () => Promise.resolve(),
    };
    const lines: string[] = [];
    const red = (c: readonly string[]) => runPreflight(c, () => ({ status: 1, output: ' FAIL  |repo| tests/repo/ideas-done-added.test.ts > x\n' }), ['tests/repo/ideas-done-added.test.ts']);
    const d: CheckDeps = { queue, prepare: () => undefined, changed: () => ['src/a.ts'], preflight: red, dir: '.scratch', newId: () => 'u1', out: (s) => { lines.push(s); } };
    expect(await runCheckPc(d)).toBe(1);
    expect(submitted).toBe(0);
    expect(lines.join('')).toContain('check:pc preflight FAILED: tests/repo/ideas-done-added.test.ts > x');
  });
});
