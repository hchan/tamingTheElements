import { describe, expect, it } from 'vitest';
import { fallbackSteps } from '../../tools/ci/cpu-fallback';

const all = (): boolean => true;

describe('fallbackSteps', () => {
  it('plans eslint, typecheck, depcruise, vitest related for lintable changed files', () => {
    expect(fallbackSteps(['src/a.ts', 'tools/b.mjs'], all)).toEqual([
      ['exec', 'eslint', 'src/a.ts', 'tools/b.mjs'],
      ['typecheck'],
      ['depcruise'],
      ['exec', 'vitest', 'related', '--run', '--passWithNoTests', 'src/a.ts', 'tools/b.mjs'],
    ]);
  });

  it('skips lint and vitest when nothing lintable changed', () => {
    expect(fallbackSteps(['README.md', 'docs/x.md'], all)).toEqual([['typecheck'], ['depcruise']]);
    expect(fallbackSteps([], all)).toEqual([['typecheck'], ['depcruise']]);
  });

  it('drops deleted files (exists false) from the lint and vitest lists', () => {
    const steps = fallbackSteps(['src/keep.ts', 'src/gone.ts'], (p) => p === 'src/keep.ts');
    expect(steps[0]).toEqual(['exec', 'eslint', 'src/keep.ts']);
    expect(steps[3]).toEqual(['exec', 'vitest', 'related', '--run', '--passWithNoTests', 'src/keep.ts']);
    expect(fallbackSteps(['src/gone.ts'], () => false)).toEqual([['typecheck'], ['depcruise']]);
  });

  it('accepts each lintable extension and rejects others', () => {
    const exts = ['ts', 'tsx', 'mts', 'cjs', 'js', 'mjs'].map((e) => `f.${e}`);
    expect(fallbackSteps(exts, all)[0]).toEqual(['exec', 'eslint', ...exts]);
    expect(fallbackSteps(['f.json', 'f.css', 'f.tsx.bak'], all)).toHaveLength(2);
  });
});
