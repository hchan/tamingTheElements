import { describe, expect, it } from 'vitest';
import { duplicateIdeas, moveBlocker, progressStillOpen, STALE_SECONDS, staleIdeas } from '../../tools/ci/ideas-stale';

describe('ideas-stale', () => {
  const now = 1_000_000;
  it('flags ideas untouched for 6+ hours only', () => {
    const ideas = [
      { slug: 'old', lastCommit: now - STALE_SECONDS },
      { slug: 'fresh', lastCommit: now - STALE_SECONDS + 1 },
      { slug: 'older', lastCommit: now - STALE_SECONDS * 3 },
    ];
    expect(staleIdeas(ideas, now)).toEqual(['old', 'older']);
  });
  it('finds slugs in both folders', () => {
    expect(duplicateIdeas(['a', 'nightly-red-self-heal', 'b'], ['nightly-red-self-heal', 'c'])).toEqual(['nightly-red-self-heal']);
    expect(duplicateIdeas(['a'], ['b'])).toEqual([]);
  });
  it('refuses to move slugs already done or in progress', () => {
    expect(moveBlocker('a', '# a', ['a'], [])).toMatch(/done/);
    expect(moveBlocker('a', '# a', [], ['a'])).toMatch(/in-progress/);
    expect(moveBlocker('a', '# a', [], ['a'], 'in-progress')).toBeNull();
  });
  it('refuses to move a file whose Progress says Still open', () => {
    const open = '# x\n\n## Progress\n- Still open: the e2e\n\n## Notes\nz\n';
    expect(progressStillOpen(open)).toBe(true);
    expect(progressStillOpen('# x\n## Progress\n- done\n## Notes\nStill open here\n')).toBe(false);
    expect(moveBlocker('a', open, [], [], 'in-progress')).toMatch(/Still open/);
  });
});

describe('returnedToBrainstormText', () => {
  it('sets status: idea and appends the note', async () => {
    const { returnedToBrainstormText } = await import('../../tools/ci/ideas-stale');
    const out = returnedToBrainstormText('---\nstatus: in-progress\npriority: low\n---\n\n# x\n', '- note');
    expect(out).toMatch(/^status: idea$/m);
    expect(out).not.toMatch(/in-progress/);
    expect(out).toMatch(/- note\n$/);
  });
  it('treats "- OPEN slice" in Progress as still open', () => {
    expect(progressStillOpen('# x\n## Progress\n- OPEN slice A (sim no): foo\n')).toBe(true);
  });
});
