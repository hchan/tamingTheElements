import { describe, expect, it } from 'vitest';
import { postMergeSteps, ratchetTestsFor } from '../../tools/ci/merge-queue-pure';

const IDEA_PATHS = 'tests/repo/e2e-idea-paths.test.ts';

describe('the merge precheck runs e2e-idea-paths when an idea or a spec changes', () => {
  it('an ideas/ diff selects it (a renamed idea a spec cites)', () => {
    expect(ratchetTestsFor(['ideas/done/x.md'])).toContain(IDEA_PATHS);
  });
  it('a tests/e2e/ diff selects it (a spec that cites a new idea path)', () => {
    expect(ratchetTestsFor(['tests/e2e/x.spec.ts'])).toContain(IDEA_PATHS);
  });
  it('skip mode runs it for an ideas/ diff', () => {
    const v = postMergeSteps('skip', ['ideas/done/x.md'], () => true).find((s) => s.includes('vitest'));
    expect(v).toContain(IDEA_PATHS);
  });
});
