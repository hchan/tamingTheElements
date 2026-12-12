import { describe, expect, it } from 'vitest';
import { cheapCheckSteps, ratchetTestsFor } from '../../tools/ci/merge-queue-pure';

const moved = ['ideas/brainstorm/x.md', 'ideas/done/x.md'];

describe('merge:queue idea-path ratchets', () => {
  it('an idea moved to done/ runs ideas-queue and the idea-path tests', () => {
    expect(ratchetTestsFor(moved)).toEqual(expect.arrayContaining(['tests/repo/ideas-queue.test.ts', 'tests/repo/e2e-idea-paths.test.ts', 'tests/repo/docs-idea-paths.test.ts']));
    expect(cheapCheckSteps(moved, () => true).some((c) => c.includes('tests/repo/e2e-idea-paths.test.ts'))).toBe(true);
  });
  it('a spec edit runs e2e-idea-paths and ideas-queue', () => {
    expect(ratchetTestsFor(['tests/e2e/a.spec.ts'])).toEqual(expect.arrayContaining(['tests/repo/e2e-idea-paths.test.ts', 'tests/repo/ideas-queue.test.ts']));
  });
  it('unrelated paths select neither', () => {
    expect(ratchetTestsFor(['tools/x.ts'])).not.toContain('tests/repo/e2e-idea-paths.test.ts');
  });
});
