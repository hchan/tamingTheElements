import { describe, expect, it } from 'vitest';
import { unmovedIdeaWarnings } from '../../tools/ci/builder-result';

describe('unmovedIdeaWarnings', () => {
  const has = (set: string[]) => (rel: string) => set.includes(rel);
  it('warns when the branch subject names a slug still in brainstorm', () => {
    const w = unmovedIdeaWarnings(['Fix thing (my-slug)'], has(['ideas/brainstorm/my-slug.md']));
    expect(w).toHaveLength(1);
    expect(w[0]).toContain('idea:move my-slug done');
  });
  it('is quiet once the idea is moved, or for filing commits and subjects without a slug', () => {
    expect(unmovedIdeaWarnings(['Fix thing (my-slug)'], has(['ideas/done/my-slug.md']))).toEqual([]);
    expect(unmovedIdeaWarnings(['Add idea (my-slug)', 'plain subject'], has(['ideas/brainstorm/my-slug.md']))).toEqual([]);
  });
});
