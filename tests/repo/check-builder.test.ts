import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseBase, planBuilder } from '../../tools/ci/check-builder';

const all = (): boolean => true;

describe('check-builder planner', () => {
  it('uses vitest related, tsc and eslint for safe changes, never a full project run', () => {
    const p = planBuilder(['src/game/app/foo.ts', 'src/ui/bar.tsx'], all);
    expect(p.risky).toBe(false);
    expect(p.steps[0]).toEqual(['exec', 'vitest', 'related', '--run', '--passWithNoTests', 'src/game/app/foo.ts', 'src/ui/bar.tsx']);
    expect(p.steps[1]).toEqual(['exec', 'tsc', '-b']);
    expect(p.steps[2]?.slice(0, 2)).toEqual(['exec', 'eslint']);
    expect(p.steps[2]).toContain('src/ui/bar.tsx');
    expect(p.steps.flat()).not.toContain('--project');
  });
  it('skips related and eslint for docs-only changes and drops deleted files', () => {
    expect(planBuilder(['docs/X.md'], all).steps).toEqual([['exec', 'tsc', '-b']]);
    expect(planBuilder(['src/gone.ts'], () => false).steps).toEqual([['exec', 'tsc', '-b']]);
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
