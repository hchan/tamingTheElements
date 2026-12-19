import { describe, expect, it } from 'vitest';
import { E2E_SCAN_TESTS, postMergeSteps } from '../../tools/ci/merge-queue-pure';

describe('no-laptop-gates (skip) post-merge steps for a spec change', () => {
  it('a changed tests/e2e spec runs touched-specs and the other e2e scan guards', () => {
    const v = postMergeSteps('skip', ['tests/e2e/online-result.spec.ts'], () => true).find((s) => s.includes('vitest'));
    expect(v).toBeDefined();
    for (const t of E2E_SCAN_TESTS) expect(v).toContain(t);
  });
  it('a src-only change still runs typecheck and eslint', () => {
    expect(postMergeSteps('skip', ['src/game/a.ts'], () => true)).toEqual([['pnpm', 'typecheck'], ['pnpm', 'exec', 'eslint', 'src/game/a.ts']]);
  });
});
