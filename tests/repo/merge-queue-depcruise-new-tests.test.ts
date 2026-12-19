import { describe, expect, it } from 'vitest';
import { postMergeSteps } from '../../tools/ci/merge-queue-pure';

const DEP = ['pnpm', 'depcruise'];
const has = (changed: string[]): boolean => postMergeSteps('skip', changed, () => true).some((s) => s.join(' ') === DEP.join(' '));

describe('merge:queue skip mode runs depcruise for src test files', () => {
  it('adds depcruise after typecheck when a src/**/*.test.ts changed', () => {
    const steps = postMergeSteps('skip', ['src/game/probe.test.ts'], () => true);
    expect(steps[0]).toEqual(['pnpm', 'typecheck']);
    expect(steps).toContainEqual(DEP);
    expect(has(['src/ui/deep/x.test.ts'])).toBe(true);
  });
  it('stays no depcruise for other changes', () => {
    expect(postMergeSteps('skip', ['src/game/a.ts', 'tests/repo/a.test.ts', 'tools/ci/x.ts'], () => true).some((s) => s.join(' ') === DEP.join(' '))).toBe(false);
  });
});
