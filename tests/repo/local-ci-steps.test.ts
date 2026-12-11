import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CORE_STEPS, E2E_STEPS, VISUAL_STEPS, browserStep } from '../../tools/ci/local-ci';

const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
const LISTS = { CORE_STEPS, VISUAL_STEPS, E2E_STEPS } as const;

describe('local-ci step lists (tools/ci/local-ci.ts)', () => {
  for (const [label, steps] of Object.entries(LISTS)) {
    it(`${label} is non-empty`, () => {
      expect(steps.length).toBeGreaterThan(0);
    });

    it.each(steps.map((s) => [s.name, s] as const))(`${label}: %s runs a package.json script named like the step`, (_n, step) => {
      expect(Object.keys(pkg.scripts)).toContain(step.args[0]);
      expect(step.name).toBe(step.args[0]);
    });
  }

  it('has no duplicate step names across the three lists', () => {
    const names = [...CORE_STEPS, ...VISUAL_STEPS, ...E2E_STEPS].map((s) => s.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('CORE_STEPS starts with lint and contains typecheck and test', () => {
    const names = CORE_STEPS.map((s) => s.name);
    expect(names[0]).toBe('lint');
    expect(names).toContain('typecheck');
    expect(names).toContain('test');
  });

  it('browserStep runs a package.json script', () => {
    expect(Object.keys(pkg.scripts)).toContain(browserStep('chromium').args[0]);
  });
});
