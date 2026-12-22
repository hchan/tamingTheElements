import { describe, expect, it } from 'vitest';
import { deriveSlug, precheck, type Folder } from '../../tools/ci/merge-precheck';

const fold = (branch: Folder, main: Folder) => (ref: 'branch' | 'main') => (ref === 'branch' ? branch : main);

describe('merge-precheck', () => {
  it('derives the last (<slug>) of the subject', () => {
    expect(deriveSlug('Fix a (b) thing (my-slug-1)')).toBe('my-slug-1');
    expect(deriveSlug('no slug here')).toBeUndefined();
  });
  it('clean: idea done on the branch, none on main -> no warnings', () => {
    const r = precheck('b', 'Do it (x-y)', fold('done', 'none'));
    expect(r.slug).toBe('x-y');
    expect(r.warnings).toEqual([]);
  });
  it('brainstorm slug on the branch -> exit 19', () => {
    const r = precheck('b', 'Do it (x-y)', fold('brainstorm', 'brainstorm'));
    expect(r.warnings.map((w) => w.code)).toEqual([19]);
  });
  it('evidence-only change list -> no exit 19; a src file keeps it', () => {
    const f = fold('brainstorm', 'brainstorm');
    expect(precheck('b', 'Do it (x-y)', f, ['ideas/in-progress/x.md']).warnings).toEqual([]);
    expect(precheck('b', 'Do it (x-y)', f, ['ideas/in-progress/x.md', 'src/a.ts']).warnings.map((w) => w.code)).toEqual([19]);
  });
  it('done on main with an open stub on the branch -> exit 18', () => {
    const r = precheck('b', 'Do it (x-y)', fold('in-progress', 'done'));
    expect(r.warnings.map((w) => w.code)).toEqual([18]);
  });
  it('no slug in the subject -> no warnings', () => {
    expect(precheck('b', 'plain', fold('brainstorm', 'done')).warnings).toEqual([]);
  });
});
