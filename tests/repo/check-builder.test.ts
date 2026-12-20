import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseBase, planBuilder, preflightGuards, repoGuardTests } from '../../tools/ci/check-builder';

const all = (): boolean => true;

const IDEA_GUARDS = ['tests/repo/ideas-links.test.ts', 'tests/repo/e2e-idea-paths.test.ts', 'tests/repo/docs-idea-paths.test.ts', 'tests/repo/ideas-no-done-twin.test.ts'];

const GUARD = (g: string[]): string[] => ['exec', 'vitest', 'run', '--project', 'repo', ...g];

describe('check-builder repo guards', () => {
  it('adds links.test.ts for md and .gitignore changes', () => {
    expect(planBuilder(['README.md'], all).steps).toContainEqual(GUARD(['tests/repo/links.test.ts']));
    expect(planBuilder(['.gitignore'], all).steps).toContainEqual(GUARD(['tests/repo/links.test.ts']));
  });
  it('adds ideas-no-todo-body.test.ts for ideas files', () => {
    expect(planBuilder(['ideas/done/x.md'], all).steps).toContainEqual(GUARD(['tests/repo/links.test.ts', 'tests/repo/ideas-no-todo-body.test.ts', ...IDEA_GUARDS]));
    expect(planBuilder(['ideas/x.txt'], all).steps).toContainEqual(GUARD(['tests/repo/ideas-no-todo-body.test.ts', ...IDEA_GUARDS]));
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
    expect(planBuilder(['src/game/a.ts', 'tests/unit/a.test.ts'], all, undefined, () => []).steps.some((s) => s.includes('--project'))).toBe(false);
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
    const p = planBuilder(['src/game/app/foo.ts', 'src/ui/bar.tsx'], all, undefined, () => []);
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

describe('check-builder guard preflight', () => {
  it('maps ideas/ changes to the idea-path guards and skips missing files', () => {
    expect(repoGuardTests(['ideas/done/x.md'], all)).toEqual(expect.arrayContaining(IDEA_GUARDS));
    expect(repoGuardTests(['ideas/done/x.md'], (p) => !p.endsWith('ideas-links.test.ts'))).not.toContain('tests/repo/ideas-links.test.ts');
    expect(repoGuardTests(['src/a.ts'], all, () => [])).toEqual([]);
  });
  it('adds the docs-claims and *-doc pins for src/ or tools/ changes only', () => {
    const files = () => ['docs-claims-batch-12-1218.test.ts', 'delayed-hyper-doc.test.ts', 'links.test.ts', 'docs-claims-x.test.ts.bak'];
    const want = ['tests/repo/delayed-hyper-doc.test.ts', 'tests/repo/docs-claims-batch-12-1218.test.ts'];
    expect(repoGuardTests(['src/core/sim/systems/arcade/super.ts'], all, files)).toEqual(want);
    expect(repoGuardTests(['tools/ci/x.ts', 'src/a.ts'], all, files)).toEqual(want);
    expect(repoGuardTests(['tests/e2e/a.spec.ts'], all, files)).not.toContain(want[0]);
  });
  it('runs the guards before a submit and stops on a red', () => {
    const calls: string[][] = [];
    const red = preflightGuards(['tools/ci/x.ts', 'ideas/done/x.md'], (g) => { calls.push(g); return 1; }, all, () => []);
    expect(red.submit).toBe(false);
    expect(red.status).toBe(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toEqual(expect.arrayContaining(IDEA_GUARDS));
    expect(preflightGuards(['ideas/done/x.md'], () => 0, all).submit).toBe(true);
    const none: string[][] = [];
    expect(preflightGuards(['tools/ci/x.ts'], (g) => { none.push(g); return 1; }, all, () => []).submit).toBe(true);
    expect(none).toHaveLength(0);
  });
});
