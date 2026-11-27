import { describe, expect, it } from 'vitest';
import { planSteps } from '../../tools/ci/gate-fast';

describe('gate-fast planSteps', () => {
  it('runs lint/typecheck/depcruise in parallel and vitest steps in a serial chain', () => {
    const p = planSteps(['src/ui/a.ts'], 'HEAD~1', ['src/ui/a.ts']);
    expect(p.parallel.map((s) => s.name)).toEqual(['lint', 'typecheck', 'depcruise']);
    expect(p.chain.map((s) => s.name)).toEqual(['test:dom', 'test:changed']);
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
});
