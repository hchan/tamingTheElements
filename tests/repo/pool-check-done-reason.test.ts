import { describe, expect, it } from 'vitest';
import * as split from '../../tools/ci/pool-check-done-reason';
import * as facade from '../../tools/ci/pool-check';

const noGit = (): string => '';

describe('pool-check-done-reason (split out of pool-check.ts)', () => {
  it('pool-check.ts re-exports the same functions', () => {
    for (const k of ['mergedOnMain', 'staleLocation', 'doneReason', 'mergedUnmoved', 'readyDoneReason', 'slugDoneReason', 'claimDoneReason', 'shippedReason'] as const) {
      expect(facade[k], k).toBe(split[k]);
    }
  });

  it('doneReason: an ideas/done file wins; nothing found is not done', () => {
    expect(split.doneReason('x', [], noGit, (p) => p === 'ideas/done/x.md')).toBe('ideas/done file exists');
    expect(split.doneReason('x', [], noGit, () => false)).toBeUndefined();
  });

  it('staleLocation flags status: done outside ideas/done', () => {
    const read = (rel: string): string | undefined => (rel === 'ideas/brainstorm/x.md' ? '---\nstatus: done\n---\n' : undefined);
    expect(split.staleLocation('x', read)).toContain('stale location');
    expect(split.staleLocation('x', undefined)).toBeUndefined();
  });

  it('mergedOnMain matches only a Merge subject ending in the slug', () => {
    expect(split.mergedOnMain('x', () => 'abc Merge thing (x)\n')).toBe(true);
    expect(split.mergedOnMain('x', () => 'abc thing (x)\n')).toBe(false);
    expect(split.mergedOnMain('x', () => { throw new Error('no main'); })).toBe(false);
  });
});
