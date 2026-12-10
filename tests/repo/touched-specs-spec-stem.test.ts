import { describe, expect, it } from 'vitest';
import { specStem } from '../../tools/ci/touched-specs-match';

describe('specStem', () => {
  it('strips the directory and the .spec.ts suffix', () => {
    expect(specStem('tests/e2e/menu.spec.ts')).toBe('menu');
  });
  it('handles a bare file name', () => {
    expect(specStem('menu.spec.ts')).toBe('menu');
  });
  it('keeps hyphenated names whole', () => {
    expect(specStem('tests/e2e/menu-nav.spec.ts')).toBe('menu-nav');
  });
  it('keeps names without the .spec.ts suffix (only basename)', () => {
    expect(specStem('tests/e2e/helper.ts')).toBe('helper.ts');
    expect(specStem('tests/e2e/menu.spec.js')).toBe('menu.spec.js');
  });
  it('strips only the final .spec.ts, so nested dots survive', () => {
    expect(specStem('a/b/c/foo.bar.spec.ts')).toBe('foo.bar');
    expect(specStem('x/a.spec.ts.spec.ts')).toBe('a.spec.ts');
  });
  it('does not strip a suffix in the middle of the name', () => {
    expect(specStem('x/menu.spec.tsx')).toBe('menu.spec.tsx');
  });
  it('ignores directories that look like specs', () => {
    expect(specStem('dir.spec.ts/menu.spec.ts')).toBe('menu');
  });
});
