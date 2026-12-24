import { describe, expect, it } from 'vitest';
import { hygieneGuards } from '../../tools/ci/guards-for-files';

const t = (n: string): string => `tests/repo/${n}.test.ts`;

describe('hygieneGuards', () => {
  it('maps a tools/ci file to the four tools/ci hygiene tests', () => {
    expect(hygieneGuards(['tools/ci/x.ts'])).toEqual(
      ['file-size', 'no-host-literals', 'tools-ci-cli-referenced', 'tools-ci-headers'].map(t),
    );
  });
  it('maps a test file to the timeout tests, and a tests/repo file to spawn-timeout-guard too', () => {
    expect(hygieneGuards(['tests/e2e/a.test.ts'])).toEqual(['no-low-test-timeouts', 'test-timeout-floor'].map(t));
    expect(hygieneGuards(['tests/repo/x.test.ts'])).toEqual(['no-low-test-timeouts', 'spawn-timeout-guard', 'test-timeout-floor'].map(t));
  });
  it('maps an ideas file to ideas-no-done-twin and ignores unrelated files', () => {
    expect(hygieneGuards(['ideas/brainstorm/a.md'])).toEqual([t('ideas-no-done-twin')]);
    expect(hygieneGuards(['docs/README.md'])).toEqual([]);
  });
  it('maps any src ts file to the guards that walk all of src', () => {
    const g = hygieneGuards(['src/ui/screens/foo.dom.test.ts']);
    expect(g).toContain(t('main-css-partials'));
    expect(g).toContain(t('dom-no-real-sleeps'));
    expect(hygieneGuards(['src/core/sim.ts'])).toContain(t('main-css-partials'));
  });
  it('never maps a hygiene test to itself', () => {
    expect(hygieneGuards([t('file-size')])).not.toContain(t('file-size'));
  });
});
