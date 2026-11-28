import { describe, expect, it } from 'vitest';
import { canRevert, EXIT_NEW_RED, isIdeasOnly, mergeIdeaSides, redVerdict, tail } from '../../tools/ci/merge-queue-pure';

describe('merge:queue new-red guard', () => {
  it('reverts when the failing step passes on the parent', () => {
    expect(redVerdict(['pnpm typecheck'], { 'pnpm typecheck': true })).toEqual({ action: 'revert', newRed: ['pnpm typecheck'], preexisting: [] });
    expect(EXIT_NEW_RED).toBe(7);
  });
  it('keeps the merge when the step also fails on the parent', () => {
    const v = redVerdict(['pnpm typecheck'], { 'pnpm typecheck': false });
    expect(v.action).toBe('keep');
    expect(v.preexisting).toEqual(['pnpm typecheck']);
  });
  it('reverts only while HEAD is still our merge on top of the recorded parent', () => {
    expect(canRevert({ pre: 'a', head: 'm', merge: 'm', firstParent: 'a' })).toBe(true);
    expect(canRevert({ pre: 'a', head: 'n', merge: 'm', firstParent: 'a' })).toBe(false);
    expect(canRevert({ pre: 'a', head: 'm', merge: 'm', firstParent: 'b' })).toBe(false);
    expect(canRevert({ pre: 'a', head: 'a', merge: 'a', firstParent: 'a' })).toBe(false);
  });
  it('tails output', () => {
    expect(tail('1\n2\n3\n4', 2)).toBe('3\n4');
  });
});

describe('merge:queue ideas-only conflicts', () => {
  it('is ideas-only only when every path is under ideas/', () => {
    expect(isIdeasOnly(['ideas/done/a.md', 'ideas/in-progress/b.md'])).toBe(true);
    expect(isIdeasOnly(['ideas/done/a.md', 'src/x.ts'])).toBe(false);
    expect(isIdeasOnly([])).toBe(false);
  });
  it('unions bodies and keeps one front matter whose status matches the folder', () => {
    const ours = '---\nstatus: in-progress\nadded: 2026-11-01\n---\n# T\n\nours line\n';
    const theirs = '---\nstatus: done\nadded: 2026-11-01\n---\n# T\n\ntheirs line\nours line\n';
    const r = mergeIdeaSides('ideas/done/x.md', ours, theirs);
    expect(r).toBe('---\nstatus: done\nadded: 2026-11-01\n---\n# T\n\nours line\ntheirs line\n');
    expect(r.match(/^---$/gm)).toHaveLength(2);
    expect(mergeIdeaSides('ideas/in-progress/x.md', ours, theirs)).toContain('status: in-progress');
  });
});
