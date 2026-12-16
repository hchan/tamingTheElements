import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EXIT_NOT_VERIFIED, fastEnv, isBuilderWorktree, planSteps, skipVerdict } from '../../tools/ci/gate-fast';

describe('gate-fast skip is never green', () => {
  it('a no-laptop-gates skip prints NOT VERIFIED and exits 3', () => {
    const v = skipVerdict();
    expect(v.line).toMatch(/^NOT VERIFIED: /);
    expect(v.code).toBe(EXIT_NOT_VERIFIED);
    expect(v.code).toBe(3);
  });
  it('the skip branch of main() returns the verdict code, not 0', () => {
    const src = readFileSync('tools/ci/gate-fast.ts', 'utf8');
    expect(src).toMatch(/skipVerdict\(\);[\s\S]{0,120}return v\.code;/);
  });
  it('skips only builder worktrees under .claude/worktrees, never the nightly push worktree (.scratch/nightly-wt)', () => {
    expect(isBuilderWorktree('/r/tamingTheElements/.claude/worktrees/agent-abc')).toBe(true);
    expect(isBuilderWorktree('/r/tamingTheElements/.claude/worktrees/agent-abc/')).toBe(true);
    expect(isBuilderWorktree('/r/tamingTheElements/.scratch/nightly-wt')).toBe(false);
    expect(isBuilderWorktree('/r/tamingTheElements')).toBe(false);
    expect(isBuilderWorktree('/r/claudetmp/wt-collect')).toBe(false);
    const src = readFileSync('tools/ci/gate-fast.ts', 'utf8');
    expect(src).toMatch(/d\.linked && isBuilderWorktree\(d\.root\) && d\.noLaptopGates\(\)/);
  });
});

describe('gate-fast planSteps', () => {
  it('runs lint/typecheck/depcruise in parallel and vitest steps in a serial chain', () => {
    const p = planSteps(['src/ui/a.ts'], 'HEAD~1', ['src/ui/a.ts']);
    expect(p.parallel.map((s) => s.name)).toEqual(['lint', 'typecheck', 'depcruise']);
    expect(p.chain.map((s) => s.name)).toEqual(['test:dom', 'test:pins', 'test:changed']);
    expect(p.chain.length).toBeGreaterThan(0);
    expect(p.chain.every((s) => s.args.includes('vitest'))).toBe(true);
    expect(p.parallel.some((s) => s.args.includes('vitest'))).toBe(false);
  });
  it('skips lint when no lintable file changed, lints all on config change', () => {
    expect(planSteps(['src/a.md'], 'HEAD~1', []).parallel.map((s) => s.name)).toEqual(['typecheck', 'depcruise']);
    expect(planSteps(['package.json'], 'HEAD~1', undefined).parallel[0]?.args).toEqual(['lint']);
  });
  it('runs the whole repo project when a path outside src/ changed', () => {
    const p = planSteps(['docs/x.md'], 'main', []);
    expect(p.chain.map((s) => s.name)).toEqual(['test:dom', 'test:core', 'test:repo']);
    expect(p.chain[1]?.args).toContain('main');
  });
  it('runs the ideas link and queue tests by name only when a file under ideas/ changed', () => {
    const withIdeas = planSteps(['ideas/brainstorm/x.md'], 'HEAD~1', []).chain;
    const step = withIdeas.find((s) => s.name === 'test:ideas');
    expect(step?.args).toEqual(expect.arrayContaining(['tests/repo/ideas-links.test.ts', 'tests/repo/ideas-queue.test.ts']));
    expect(withIdeas.findIndex((s) => s.name === 'test:ideas')).toBeLessThan(withIdeas.findIndex((s) => s.name === 'test:repo'));
    for (const c of [['docs/x.md'], ['src/ui/a.ts'], ['tests/repo/ideas-links.test.ts']]) {
      expect(planSteps(c, 'HEAD~1', []).chain.some((s) => s.name === 'test:ideas')).toBe(false);
    }
  });
  it('caches eslint per worktree under the gitignored .scratch and typechecks incrementally', () => {
    const args = planSteps(['src/ui/a.ts'], 'HEAD~1', ['src/ui/a.ts']).parallel[0]?.args ?? [];
    expect(args).toContain('--cache');
    expect(args[args.indexOf('--cache-location') + 1]).toBe('.scratch/eslintcache');
    expect(readFileSync('.gitignore', 'utf8')).toMatch(/^\.scratch\/$/m);
    for (const n of ['core', 'app', 'node']) {
      const c = JSON.parse(readFileSync(`tsconfig.${n}.json`, 'utf8')) as { compilerOptions: Record<string, unknown> };
      expect(c.compilerOptions['incremental']).toBe(true);
      expect(c.compilerOptions['tsBuildInfoFile']).toBe(`./.scratch/tsbuildinfo/${n}.tsbuildinfo`);
    }
  });
});

describe('gate-fast cache wiring', () => {
  it('imports gate-cache and honours --force', () => {
    const src = readFileSync('tools/ci/gate-fast.ts', 'utf8');
    expect(src).toContain("from './gate-cache'");
    expect(src).toContain('cacheDisabled(process.argv');
  });
});

describe('gate-fast worker cap and cpu slot', () => {
  it('always caps vitest workers at max(2, cores/4) and keeps an explicit value', () => {
    expect(fastEnv({}, 14)['VITEST_MAX_WORKERS']).toBe('3');
    expect(fastEnv({}, 4)['VITEST_MAX_WORKERS']).toBe('2');
    expect(fastEnv({ VITEST_MAX_WORKERS: '7' }, 14)['VITEST_MAX_WORKERS']).toBe('7');
  });
  it('runs the gate:fast script under the cpu slot', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['gate:fast']).toBe('tsx tools/ci/gate-fast-entry.ts');
  });
});
