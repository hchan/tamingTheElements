import { describe, expect, it } from 'vitest';
import { precheckSteps, precheckThenSubmit } from '../../tools/ci/check-builder-precheck';

const all = (): boolean => true;

describe('check:builder local precheck before the PC submit', () => {
  it('plans eslint of changed files plus the affected repo tests', () => {
    const steps = precheckSteps(['tools/ci/x.ts', 'README.md'], 'main', (l) => (l.some((p) => p.endsWith('.md')) ? ['tests/repo/links.test.ts'] : []), all);
    expect(steps.map((s) => s.name)).toEqual(['lint', 'test:repo-changed']);
    expect(steps[0]?.args).toContain('tools/ci/x.ts');
    expect(steps[1]?.args).toEqual(expect.arrayContaining(['--changed', 'main', 'tests/repo/links.test.ts']));
  });
  it('a red precheck names the failing step and never submits', () => {
    let submitted = 0;
    const r = precheckThenSubmit(precheckSteps(['tools/ci/x.ts'], 'main', (l) => (l.some((p) => p.endsWith('.md')) ? ['tests/repo/links.test.ts'] : []), all), (s) => (s.name === 'lint' ? 1 : 0), () => { submitted++; return 0; });
    expect(r.submit).toBe(false);
    expect(r.failed).toBe('lint');
    expect(r.rc).toBe(1);
    expect(r.ran).toEqual(['lint']);
    expect(submitted).toBe(0);
  });
  it('a green precheck submits once and returns the submit result', () => {
    let submitted = 0;
    const r = precheckThenSubmit(precheckSteps(['tools/ci/x.ts'], 'main', (l) => (l.some((p) => p.endsWith('.md')) ? ['tests/repo/links.test.ts'] : []), all), () => 0, () => { submitted++; return 7; });
    expect(r.submit).toBe(true);
    expect(r.rc).toBe(7);
    expect(submitted).toBe(1);
  });
});
