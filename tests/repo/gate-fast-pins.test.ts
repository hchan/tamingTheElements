import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PIN_TESTS, planSteps } from '../../tools/ci/gate-fast';

describe('gate-fast always runs the tree-wide pin tests', () => {
  it('a src-only change still runs the pin tests by name, before the changed tests', () => {
    const chain = planSteps(['src/ui/a.ts'], 'HEAD~1', []).chain;
    const pins = chain.find((s) => s.name === 'test:pins');
    expect(pins?.args).toEqual(expect.arrayContaining(['tests/repo/repo-map.test.ts', 'tests/repo/file-size.test.ts', 'tests/repo/ideas-queue.test.ts']));
    expect(chain.findIndex((s) => s.name === 'test:pins')).toBeLessThan(chain.findIndex((s) => s.name === 'test:changed'));
  });
  it('every pin test file exists', () => {
    for (const f of PIN_TESTS) expect(existsSync(f), f).toBe(true);
  });
});

describe('gate-fast runs the orphan-module guard when src/game or src/ui files change', () => {
  const guard = 'tests/repo/no-orphan-game-modules.test.ts';
  const pinArgs = (changed: string[]): string[] => planSteps(changed, 'HEAD~1', []).chain.find((s) => s.name === 'test:pins')?.args ?? [];
  it('a diff touching src/game or src/ui selects the guard by name', () => {
    expect(pinArgs(['src/game/x.ts'])).toContain(guard);
    expect(pinArgs(['src/ui/y.tsx'])).toContain(guard);
  });
  it('a core-only or test-only src diff does not', () => {
    expect(pinArgs(['src/core/z.ts'])).not.toContain(guard);
  });
  it('the guard file exists', () => {
    expect(existsSync(guard)).toBe(true);
  });
});

describe('gate-fast runs the ideas pin list test when a new ideas pin test is in the diff', () => {
  const pinsTest = 'tests/repo/gate-fast-ideas-pins.test.ts';
  const names = (changed: string[]): string[] => planSteps(changed, 'HEAD~1', []).chain.flatMap((s) => s.args);
  it('a new or renamed ideas-*, docs-idea* or known-red-ideas-exist test selects it by name', () => {
    for (const f of ['tests/repo/ideas-new-thing.test.ts', 'tests/repo/docs-idea-x.test.ts', 'tests/repo/known-red-ideas-exist.test.ts']) {
      const chain = planSteps(['ideas/brainstorm/a.md', f], 'HEAD~1', []).chain;
      expect(chain.find((s) => s.name === 'test:ideas-pins')?.args, f).toContain(pinsTest);
    }
  });
  it('an unrelated diff does not add the extra step', () => {
    expect(names(['tests/repo/other.test.ts', 'ideas/brainstorm/a.md'])).not.toContain('test:ideas-pins');
  });
});
