import { describe, expect, it } from 'vitest';
import { IDEA_TESTS, finalLine, liteSteps } from '../../tools/ci/builder-lite';
import { ALWAYS_GUARDS } from '../../tools/ci/mq-add-guards-precheck-pure';
import { skipVerdict } from '../../tools/ci/gate-fast';

describe('gate:builder-lite', () => {
  it('picks the step list for a fixture diff', () => {
    const steps = liteSteps(['src/a.ts', 'tests/repo/x.test.ts', 'docs/a.md']);
    expect(steps.map((s) => s.name)).toEqual(['typecheck', 'depcruise', 'eslint', 'vitest']);
    expect(steps[2]?.args.slice(-2)).toEqual(['src/a.ts', 'tests/repo/x.test.ts']);
    expect(steps[3]?.args.slice(-1)).toEqual(['tests/repo/x.test.ts']);
  });
  it('always runs typecheck and depcruise, skips eslint/vitest with nothing to run', () => {
    expect(liteSteps(['docs/a.md']).map((s) => s.name)).toEqual(['typecheck', 'depcruise']);
  });
  it('adds idea tests when ideas/ changed', () => {
    const v = liteSteps(['ideas/done/x.md']).find((s) => s.name === 'vitest');
    expect(v?.args).toEqual(expect.arrayContaining(IDEA_TESTS));
  });
  it('runs the mq-add pre-queue guard set (rc 85 causes) as a repo-guards step', () => {
    const g = liteSteps(['tools/ci/x.ts'], ['tests/repo/file-size.test.ts']).find((s) => s.name === 'repo-guards');
    expect(g?.args).toEqual(expect.arrayContaining(['--project', 'repo', 'tests/repo/file-size.test.ts', ...ALWAYS_GUARDS]));
  });
  it('prints the NOT FULL GATE line and the exit-3 message names the command', () => {
    expect(finalLine(true)).toBe('NOT FULL GATE: builder-lite pass');
    expect(finalLine(false)).toBe('NOT FULL GATE: builder-lite fail');
    expect(skipVerdict().line).toContain('gate:builder-lite');
    expect(skipVerdict().code).toBe(3);
  });
});

describe('gate:builder-lite scan guards', () => {
  const guards = (changed: string[]): string[] => liteSteps(changed, []).find((s) => s.name === 'repo-guards')?.args ?? [];
  it('adds dark-flags-ledger for a src/core diff only', () => {
    expect(guards(['src/core/flags.ts'])).toContain('tests/repo/dark-flags-ledger.test.ts');
    expect(guards(['tools/ci/x.ts', 'src/game/a.ts'])).not.toContain('tests/repo/dark-flags-ledger.test.ts');
  });
});
