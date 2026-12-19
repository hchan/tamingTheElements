import { describe, expect, it } from 'vitest';
import { movableUnmoved, staleFixLine, staleIdeasLine } from '../../tools/ci/pool-check-next';

describe('pool-check-skip-merged-ideas', () => {
  const has = (...slugs: string[]) => (s: string): boolean => slugs.includes(s);
  it('keeps a merged idea that is still in brainstorm and has no done twin', () => {
    expect(movableUnmoved(['a', 'b'], has('a', 'b'), has())).toEqual(['a', 'b']);
  });
  it('drops an idea already moved (no brainstorm file): no hint after the move', () => {
    const slugs = movableUnmoved(['a'], has(), has('a'));
    expect(slugs).toEqual([]);
    expect(staleIdeasLine(slugs)).toBeUndefined();
    expect(staleFixLine(slugs)).toBeUndefined();
  });
  it('drops an idea whose ideas/done twin exists: idea:move would fail with "already exists"', () => {
    expect(movableUnmoved(['a', 'b'], has('a', 'b'), has('b'))).toEqual(['a']);
  });
  it('yields one action line for all movable slugs', () => {
    expect(staleFixLine(movableUnmoved(['a', 'b'], has('a', 'b'), has()))).toBe('fix: corepack pnpm -s idea:move a done && corepack pnpm -s idea:move b done');
  });
});
