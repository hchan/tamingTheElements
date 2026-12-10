import { describe, expect, it } from 'vitest';
import { SPEC_RE } from '../../tools/ci/touched-specs-match';

describe('SPEC_RE', () => {
  it('matches a Playwright spec path', () => {
    expect(SPEC_RE.test('tests/e2e/a.spec.ts')).toBe(true);
  });

  it.each(['a.spec.tsx', 'a.test.ts', 'a.spec.ts.bak', 'spec.ts'])('does not match %s', (file) => {
    expect(SPEC_RE.test(file)).toBe(false);
  });
});
