import { describe, expect, it } from 'vitest';
import { guardsForFiles, mentionsPath } from '../../tools/ci/guards-for-files';

describe('guards-for-files audit (1218ax)', () => {
  it('mentionsPath matches the full path anywhere in the source', () => {
    expect(mentionsPath('read src/core/a.ts here', 'src/core/a.ts')).toBe(true);
    expect(mentionsPath('nothing relevant', 'src/core/a.ts')).toBe(false);
  });

  it('mentionsPath matches a basename only inside a quote, backtick or slash literal', () => {
    expect(mentionsPath(`x('a.ts')`, 'src/core/a.ts')).toBe(true);
    expect(mentionsPath('x("a.ts")', 'src/core/a.ts')).toBe(true);
    expect(mentionsPath('x(`a.ts`)', 'src/core/a.ts')).toBe(true);
    expect(mentionsPath(`x('lib/a.ts')`, 'src/core/a.ts')).toBe(true);
    expect(mentionsPath('see a.ts', 'src/core/a.ts')).toBe(false);
    expect(mentionsPath(`'xa.ts'`, 'src/core/a.ts')).toBe(false);
    expect(mentionsPath(`'a.ts'`, 'src/')).toBe(false);
  });

  it('mentionsPath escapes regex metacharacters in the basename', () => {
    expect(mentionsPath(`'aXts'`, 'dir/a.ts')).toBe(false);
    expect(mentionsPath(`'a.ts'`, 'dir/a.ts')).toBe(true);
    expect(mentionsPath(`'a+b'`, 'dir/a+b')).toBe(true);
    expect(mentionsPath(`'aab'`, 'dir/a+b')).toBe(false);
  });

  it('guardsForFiles returns sorted keys, skips self-mapping, tolerates empty input', () => {
    const tests = { 'tests/repo/z.test.ts': `'q.ts'`, 'tests/repo/a.test.ts': 'src/q.ts', 'tests/repo/m.test.ts': 'none' };
    expect(guardsForFiles(['src/q.ts'], tests)).toEqual(['tests/repo/a.test.ts', 'tests/repo/z.test.ts']);
    expect(guardsForFiles(['tests/repo/a.test.ts'], { 'tests/repo/a.test.ts': 'tests/repo/a.test.ts' })).toEqual([]);
    expect(guardsForFiles(['tests/repo/a.test.ts', 'src/q.ts'], { 'tests/repo/a.test.ts': 'tests/repo/a.test.ts' })).toEqual([]);
    expect(guardsForFiles([], tests)).toEqual([]);
    expect(guardsForFiles(['src/q.ts'], {})).toEqual([]);
  });
});
