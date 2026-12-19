import { describe, expect, it } from 'vitest';
import { postMergeSteps } from '../../tools/ci/merge-queue-pure';

describe('merge:queue no-laptop-gates step list', () => {
  it('keeps typecheck and adds eslint of the changed lintable files that exist', () => {
    const steps = postMergeSteps('skip', ['src/a.ts', 'tests/b.test.ts', 'README.md', 'gone.ts'], (p) => p !== 'gone.ts');
    expect(steps[0]).toEqual(['pnpm', 'typecheck']);
    expect(steps).toContainEqual(['pnpm', 'exec', 'eslint', 'src/a.ts', 'tests/b.test.ts']);
  });
  it('has no eslint step when nothing lintable changed', () => {
    const steps = postMergeSteps('skip', ['README.md'], () => true);
    expect(steps.some((s) => s.includes('eslint'))).toBe(false);
    expect(steps[0]).toEqual(['pnpm', 'typecheck']);
  });
});
