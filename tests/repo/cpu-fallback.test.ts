import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { branchChanges, fallbackSteps, notGateCommitLine } from '../../tools/ci/cpu-fallback';

describe('branchChanges (stale base)', () => {
  it('lists only files this branch changed, not files changed on main since the merge-base', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'cpu-fallback-'));
    try {
      const sh = (...a: string[]): string => execFileSync('git', a, { cwd: dir, encoding: 'utf8', timeout: 60_000 });
      const put = (f: string, s: string): void => {
        writeFileSync(join(dir, f), s);
      };
      sh('init', '-q', '-b', 'main');
      sh('config', 'user.email', 't@t');
      sh('config', 'user.name', 't');
      sh('config', 'commit.gpgsign', 'false');
      put('a.ts', '1');
      sh('add', '.');
      sh('commit', '-qm', 'base');
      sh('checkout', '-qb', 'feat');
      put('mine.ts', '1');
      sh('add', '.');
      sh('commit', '-qm', 'mine');
      sh('checkout', '-q', 'main');
      put('a.ts', '2');
      sh('commit', '-qam', 'main fix');
      sh('checkout', '-q', 'feat');
      put('wip.ts', '1');
      const r = branchChanges((a) => sh(...a).split('\n').filter(Boolean));
      expect([...r.files].sort()).toEqual(['mine.ts', 'wip.ts']);
      expect(r.base).toBe(sh('rev-parse', 'main~1').trim());
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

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

describe('notGateCommitLine', () => {
  it('states unmistakably that no full gate:commit ran', () => {
    expect(notGateCommitLine(3)).toBe('NOT a full gate:commit: cpu-fallback ran only 3 targeted test files');
  });

  it('is printed last by cpu-fallback.ts main', () => {
    const src = readFileSync(join(process.cwd(), 'tools/ci/cpu-fallback.ts'), 'utf8');
    expect(src.trimEnd().split('\n').filter((l) => l.includes('console.log(notGateCommitLine(n))'))).toHaveLength(1);
    expect(src.indexOf('console.log(notGateCommitLine(n))')).toBeGreaterThan(src.indexOf('cpu-fallback pass (manual'));
  });
});
