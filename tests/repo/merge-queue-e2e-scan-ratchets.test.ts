import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { E2E_SCAN_TESTS, cheapCheckSteps, ratchetTestsFor } from '../../tools/ci/merge-queue-pure';

describe('spec-only changes run every tests/repo guard that scans tests/e2e', () => {
  it('a changed or added spec selects all of them, including touched-specs and the inline-raf guard', () => {
    const picked = ratchetTestsFor(['tests/e2e/new-thing.spec.ts']);
    for (const t of E2E_SCAN_TESTS) expect(picked).toContain(t);
    expect(picked).toContain('tests/repo/e2e-inline-raf-guard.test.ts');
  });
  it('a non-spec helper under tests/e2e selects them too, and the cheap check carries them', () => {
    const steps = cheapCheckSteps(['tests/e2e/helpers/frames.ts'], () => true);
    expect(steps.some((s) => s.includes('tests/repo/touched-specs.test.ts'))).toBe(true);
  });
  it('an unrelated change does not select the inline-raf guard, and every listed test exists', () => {
    expect(ratchetTestsFor(['docs/REPO-MAP.md'])).not.toContain('tests/repo/e2e-inline-raf-guard.test.ts');
    for (const t of E2E_SCAN_TESTS) expect(existsSync(t)).toBe(true);
  });
});
