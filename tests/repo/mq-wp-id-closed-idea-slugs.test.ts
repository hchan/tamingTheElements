import { describe, expect, it } from 'vitest';
import { closedIdeaSlugs } from '../../tools/ci/mq-wp-id-pure';

describe('closedIdeaSlugs', () => {
  it('counts ideas/done/<slug>.md paths', () => {
    expect(closedIdeaSlugs(['ideas/done/foo.md', 'ideas/done/bar-baz.md'])).toEqual(['foo', 'bar-baz']);
  });

  it('ignores brainstorm and in-progress ideas', () => {
    expect(closedIdeaSlugs(['ideas/brainstorm/foo.md'])).toEqual([]);
    expect(closedIdeaSlugs(['ideas/in-progress/foo.md'])).toEqual([]);
    expect(closedIdeaSlugs(['ideas/brainstorm/a.md', 'ideas/done/b.md'])).toEqual(['b']);
  });

  it('ignores nested, non-md and non-idea paths', () => {
    expect(closedIdeaSlugs(['ideas/done/sub/foo.md', 'ideas/done/foo.txt', 'ideas/done/.md', 'src/ideas/done/foo.md', 'tools/ci/x.ts', 'ideas/done'])).toEqual([]);
  });

  it('collapses duplicates and keeps first-seen order', () => {
    expect(closedIdeaSlugs(['ideas/done/b.md', 'ideas/done/a.md', 'ideas/done/b.md'])).toEqual(['b', 'a']);
  });

  it('returns [] for empty input', () => {
    expect(closedIdeaSlugs([])).toEqual([]);
  });
});
