import { describe, expect, it } from 'vitest';
import { alreadyDoneProblems } from '../../tools/ci/scout-brief-check';

const brief = (slug: string, pool = 'pool:check exit 13 (new slug)'): string => `## ${slug}\nfiles: x.ts\n${pool}\n`;
const known = { doneSlugs: new Set(['in-done']), mergeSubjects: ['Merge Foo (merged-one)'], commitSubjects: ['Add thing (committed-one)'] };

describe('alreadyDoneProblems', () => {
  it('flags a slug with an ideas/done file', () => {
    expect(alreadyDoneProblems(brief('in-done'), known)).toEqual([expect.stringContaining('STALE in-done: already in ideas/done')]);
  });
  it('flags a slug in ideas/in-progress', () => {
    expect(alreadyDoneProblems(brief('wip'), known, new Set(['wip']))).toEqual([expect.stringContaining('in-progress')]);
  });
  it('flags a slug named in a commit or merge subject', () => {
    expect(alreadyDoneProblems(brief('committed-one'), known)).toHaveLength(1);
    expect(alreadyDoneProblems(brief('merged-one'), known)).toHaveLength(1);
  });
  it('passes a clean slug and a longer slug containing a known one', () => {
    expect(alreadyDoneProblems(brief('fresh'), known)).toEqual([]);
    expect(alreadyDoneProblems(brief('in-done-extra'), known)).toEqual([]);
  });
  it('passes a dropped block', () => {
    expect(alreadyDoneProblems(brief('in-done', 'pool:check exit 10 dropped'), known)).toEqual([]);
  });
});
