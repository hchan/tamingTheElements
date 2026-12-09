import { describe, expect, it } from 'vitest';
import { blockedByReason } from '../../tools/ci/pool-check-deps';
import { blockedByTokens, mainIdeaLookup } from '../../tools/ci/pool-main-ideas';
import type { Git } from '../../tools/ci/pool-done';

const MAIN = new Set(['ideas/done/dep-a.md', 'ideas/brainstorm/dep-b.md', 'ideas/in-progress/dep-c.md']);
const idea = (bb: string): string => `---\nstatus: idea\nblocked-by: ${bb}\n---\n# x\n`;
const TEXTS = [idea('dep-a'), idea('dep-b, dep-d'), idea('dep-c'), idea('owner dep-a'), idea('none'), '# no front matter\n'];

/** Fake git: `cat-file --batch-check` answers per input line; every call is recorded. */
function fakeGit(calls: string[][]): Git {
  return (args, input) => {
    calls.push(args);
    if (args[0] !== 'cat-file') throw new Error('unexpected git call');
    const rows = (input ?? '').split('\n').filter(Boolean).map((l) => (MAIN.has(l.slice('main:'.length)) ? 'abc123 blob 10' : `${l} missing`));
    return `${rows.join('\n')}\n`;
  };
}

describe('pool:check blocked-by batch', () => {
  it('collects slug tokens from blocked-by values only', () => {
    expect(blockedByTokens(TEXTS).sort()).toEqual(['dep-a', 'dep-b', 'dep-c', 'dep-d']);
  });

  it('resolves N ideas with one cat-file call and never the per-path fallback', () => {
    const calls: string[][] = [];
    const slow: string[] = [];
    const l = mainIdeaLookup(fakeGit(calls), TEXTS, (rel) => { slow.push(rel); return MAIN.has(rel); });
    for (const t of TEXTS) blockedByReason(t, l.doneOnMain, l.isIdeaOnMain);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.slice(0, 2)).toEqual(['cat-file', '--batch-check']);
    expect(slow).toEqual([]);
  });

  it('gives the same blocked-by output as the per-path reader', () => {
    const slowDone = (s: string): boolean => MAIN.has(`ideas/done/${s}.md`);
    const slowIdea = (s: string): boolean => ['brainstorm', 'in-progress', 'done'].some((d) => MAIN.has(`ideas/${d}/${s}.md`));
    const l = mainIdeaLookup(fakeGit([]), TEXTS, (rel) => MAIN.has(rel));
    for (const t of TEXTS) expect(blockedByReason(t, l.doneOnMain, l.isIdeaOnMain)).toEqual(blockedByReason(t, slowDone, slowIdea));
  });

  it('falls back to the per-path reader when the batch fails or a slug was not seen', () => {
    const l = mainIdeaLookup(() => { throw new Error('boom'); }, TEXTS, (rel) => MAIN.has(rel));
    expect(l.doneOnMain('dep-a')).toBe(true);
    expect(l.isIdeaOnMain('dep-c')).toBe(true);
    expect(l.isIdeaOnMain('dep-zzz')).toBe(false);
  });
});
