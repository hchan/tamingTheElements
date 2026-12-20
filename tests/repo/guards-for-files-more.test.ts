import { describe, expect, it } from 'vitest';
import { guardsForFiles, mentionsPath } from '../../tools/ci/guards-for-files';

describe('mentionsPath (more)', () => {
  it('matches the full repo path even when it is not quoted', () => {
    expect(mentionsPath('see src/game/x.ts for details', 'src/game/x.ts')).toBe(true);
  });
  it('matches a basename after a slash or an opening quote or backtick, each closed by a quote', () => {
    expect(mentionsPath("join(dir, 'main.css')", 'src/ui/main.css')).toBe(true);
    expect(mentionsPath('join(dir, "main.css")', 'src/ui/main.css')).toBe(true);
    expect(mentionsPath('join(dir, `main.css`)', 'src/ui/main.css')).toBe(true);
    expect(mentionsPath("join(dir, 'ui/main.css')", 'src/other/main.css')).toBe(true);
  });
  it('needs a leading delimiter and a closing quote around the basename', () => {
    expect(mentionsPath('remain.css is not it', 'src/ui/main.css')).toBe(false);
    expect(mentionsPath("a 'main.css", 'src/ui/main.css')).toBe(false);
    expect(mentionsPath("xmain.css'", 'src/ui/main.css')).toBe(false);
    expect(mentionsPath("'main.css", 'src/ui/main.css')).toBe(false);
  });
  it('treats regex metacharacters in the basename literally', () => {
    expect(mentionsPath("'mainxcss'", 'src/ui/main.css')).toBe(false);
    expect(mentionsPath("'a+b.ts'", 'src/a+b.ts')).toBe(true);
    expect(mentionsPath("'aab.ts'", 'src/a+b.ts')).toBe(false);
  });
});

describe('guardsForFiles (more)', () => {
  it('returns matches sorted regardless of insertion order', () => {
    const tests = { 'tests/repo/z.test.ts': "'x.ts'", 'tests/repo/a.test.ts': "'x.ts'", 'tests/repo/m.test.ts': "'x.ts'" };
    expect(guardsForFiles(['src/x.ts'], tests)).toEqual(['tests/repo/a.test.ts', 'tests/repo/m.test.ts', 'tests/repo/z.test.ts']);
  });
  it('a test never maps to itself but still maps to other changed files', () => {
    const tests = { 'tests/repo/a.test.ts': "tests/repo/a.test.ts and 'x.ts'" };
    expect(guardsForFiles(['tests/repo/a.test.ts'], tests)).toEqual([]);
    expect(guardsForFiles(['tests/repo/a.test.ts', 'src/x.ts'], tests)).toEqual(['tests/repo/a.test.ts']);
  });
  it('selects a test when any one changed file is mentioned, not only all', () => {
    const tests = { 'tests/repo/a.test.ts': "'one.ts'" };
    expect(guardsForFiles(['src/one.ts', 'src/two.ts'], tests)).toEqual(['tests/repo/a.test.ts']);
  });
  it('returns nothing for no changed files', () => {
    expect(guardsForFiles([], { 'tests/repo/a.test.ts': "'x.ts'" })).toEqual([]);
  });
});
