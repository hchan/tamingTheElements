import { describe, expect, it } from 'vitest';
import { normalizePath, parseNulList, sameRef, sameSpec } from '../../tools/ci/nightly-fix-logic-paths';

describe('nightly-fix path helpers', () => {
  it('normalizePath converts backslashes, strips a leading ./ and collapses repeated slashes', () => {
    expect(normalizePath('.\\tests\\e2e\\a.spec.ts')).toBe('tests/e2e/a.spec.ts');
    expect(normalizePath('./src//game///x.ts')).toBe('src/game/x.ts');
    expect(normalizePath('src/core/x.ts')).toBe('src/core/x.ts');
  });

  it('sameSpec matches equal paths and a bare file name against a full path (both directions)', () => {
    expect(sameSpec('a.spec.ts', 'a.spec.ts')).toBe(true);
    expect(sameSpec('tests/e2e/a.spec.ts', 'a.spec.ts')).toBe(true);
    expect(sameSpec('a.spec.ts', 'tests/e2e/a.spec.ts')).toBe(true);
  });

  it('sameSpec does not match a partial file-name suffix or different files', () => {
    expect(sameSpec('tests/e2e/xa.spec.ts', 'a.spec.ts')).toBe(false);
    expect(sameSpec('a.spec.ts', 'b.spec.ts')).toBe(false);
  });

  it('sameRef needs both the spec and the title to match', () => {
    expect(sameRef({ file: 'tests/e2e/a.spec.ts', title: 't' }, { file: 'a.spec.ts', title: 't' })).toBe(true);
    expect(sameRef({ file: 'a.spec.ts', title: 't' }, { file: 'a.spec.ts', title: 'u' })).toBe(false);
  });

  it('parseNulList splits on NUL and drops empty records', () => {
    expect(parseNulList('a\0b c\0\0')).toEqual(['a', 'b c']);
    expect(parseNulList('')).toEqual([]);
  });
});
