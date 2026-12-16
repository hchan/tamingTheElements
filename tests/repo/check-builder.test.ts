import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseBase, planBuilder } from '../../tools/ci/check-builder';

const all = (): boolean => true;

const GUARD = (g: string[]): string[] => ['exec', 'vitest', 'run', '--project', 'repo', ...g];

describe('check-builder repo guards', () => {
  it('adds links.test.ts for md and .gitignore changes', () => {
    expect(planBuilder(['README.md'], all).steps).toContainEqual(GUARD(['tests/repo/links.test.ts']));
    expect(planBuilder(['.gitignore'], all).steps).toContainEqual(GUARD(['tests/repo/links.test.ts']));
  });
  it('adds ideas-no-todo-body.test.ts for ideas files', () => {
    expect(planBuilder(['ideas/done/x.md'], all).steps).toContainEqual(GUARD(['tests/repo/links.test.ts', 'tests/repo/ideas-no-todo-body.test.ts']));
    expect(planBuilder(['ideas/x.txt'], all).steps).toContainEqual(GUARD(['tests/repo/ideas-no-todo-body.test.ts']));
  });
  it('adds spawn-timeout-guard.test.ts for tests/repo test files', () => {
    expect(planBuilder(['tests/repo/new.test.ts'], all).steps).toContainEqual(GUARD(['tests/repo/spawn-timeout-guard.test.ts']));
  });
  it('adds test-tiers.test.ts for a new or changed e2e spec (missing tier entry)', () => {
    const steps = planBuilder(['tests/e2e/brand-new.spec.ts'], all).steps;
    expect(steps.some((s) => s.includes('tests/repo/test-tiers.test.ts'))).toBe(true);
  });
  it('adds touched-specs and e2e-inline-raf-guard tests for an e2e spec change (unmapped or raw-rAF spec reddened main)', () => {
    const steps = planBuilder(['tests/e2e/brand-new.spec.ts'], all).steps;
    expect(steps.some((s) => s.includes('tests/repo/touched-specs.test.ts') && s.includes('tests/repo/e2e-inline-raf-guard.test.ts'))).toBe(true);
    expect(planBuilder(['src/game/a.ts'], all).steps.some((s) => s.includes('tests/repo/touched-specs.test.ts'))).toBe(false);
  });
  it('adds nothing for unrelated changes and deleted files', () => {
    expect(planBuilder(['src/game/a.ts', 'tests/unit/a.test.ts'], all).steps.some((s) => s.includes('--project'))).toBe(false);
    expect(planBuilder(['ideas/done/x.md'], () => false).steps).toEqual([['typecheck']]);
  });
  it('keeps the risky verdict unchanged', () => {
    expect(planBuilder(['src/core/sim.ts', 'README.md'], all).steps).toEqual([['gate:fast']]);
  });
});

describe('check-builder planner', () => {
  it('adds one depcruise step last when a src .ts file changed, never otherwise', () => {
    const all = () => true;
    const src = planBuilder(['src/ui/x.test.ts'], all, () => new Map()).steps;
    expect(src.filter((s) => s[0] === 'depcruise')).toEqual([['depcruise']]);
    expect(src.at(-1)).toEqual(['depcruise']);
    expect(planBuilder(['tests/repo/x.test.ts', 'docs/X.md'], all).steps.some((s) => s[0] === 'depcruise')).toBe(false);
    expect(planBuilder(['src/ui/gone.ts'], () => false).steps).toEqual([['typecheck']]);
  });

  it('uses vitest related, typecheck and eslint for safe changes, never a full project run', () => {
    const p = planBuilder(['src/game/app/foo.ts', 'src/ui/bar.tsx'], all);
    expect(p.risky).toBe(false);
    expect(p.steps[0]).toEqual(['exec', 'vitest', 'related', '--run', '--passWithNoTests', 'src/game/app/foo.ts', 'src/ui/bar.tsx']);
    expect(p.steps[1]).toEqual(['typecheck']);
    expect(p.steps[2]?.slice(0, 2)).toEqual(['exec', 'eslint']);
    expect(p.steps[2]).toContain('src/ui/bar.tsx');
    expect(p.steps.flat()).not.toContain('--project');
  });
  it('skips related and eslint for docs-only changes and drops deleted files', () => {
    expect(planBuilder(['docs/X.md'], all).steps).toEqual([GUARD(['tests/repo/links.test.ts']), ['typecheck']]);
    expect(planBuilder(['src/gone.ts'], () => false).steps).toEqual([['typecheck']]);
  });
  it('sends risk paths to gate:fast', () => {
    for (const f of ['src/core/sim.ts', 'package.json', 'tools/ci/gate.ts']) {
      const p = planBuilder(['src/game/a.ts', f], all);
      expect(p.risky).toBe(true);
      expect(p.steps).toEqual([['gate:fast']]);
    }
  });
  it('parses --base', () => {
    expect(parseBase([])).toBe('main');
    expect(parseBase(['--base', 'HEAD~2'])).toBe('HEAD~2');
  });
});

describe('check-builder cache wiring', () => {
  it('uses gate-cache, bypasses on --force and passes its base to the risky gate:fast', () => {
    const src = readFileSync('tools/ci/check-builder.ts', 'utf8');
    expect(src).toContain("from './gate-cache'");
    expect(src).toContain('cacheDisabled(argv');
    expect(src).toContain("'--base', base");
  });
});
