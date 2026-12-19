import { describe, expect, it } from 'vitest';
import { lintableChanged } from '../../tools/ci/merge-queue-lint';

describe('lintableChanged', () => {
  const all = (): boolean => true;
  it('keeps every lintable extension', () => {
    const f = ['a.ts', 'b.tsx', 'c.mts', 'd.cjs', 'e.js', 'f.mjs'];
    expect(lintableChanged(f, all)).toEqual(f);
  });
  it('drops non-lintable files', () => {
    expect(lintableChanged(['a.md', 'b.json', 'c.css', 'd.ts.bak', 'tsfile', 'x.d.cts'], all)).toEqual([]);
  });
  it('drops files that no longer exist (deleted in the branch)', () => {
    expect(lintableChanged(['gone.ts', 'here.ts'], (p) => p === 'here.ts')).toEqual(['here.ts']);
  });
  it('keeps order and paths', () => {
    expect(lintableChanged(['z/b.ts', 'a/a.js'], all)).toEqual(['z/b.ts', 'a/a.js']);
  });
});
