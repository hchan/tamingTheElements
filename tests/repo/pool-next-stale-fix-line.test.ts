import { describe, expect, it } from 'vitest';
import { orderNextLines, staleFixLine } from '../../tools/ci/pool-check-next';

describe('pool-next-merged-not-done-move-cmd', () => {
  it('prints nothing with no stale slugs', () => {
    expect(staleFixLine([])).toBeUndefined();
  });
  it('prints one idea:move command for one slug', () => {
    expect(staleFixLine(['a'])).toBe('fix: corepack pnpm -s idea:move a done');
  });
  it('chains several slugs with &&', () => {
    expect(staleFixLine(['a', 'b'])).toBe('fix: corepack pnpm -s idea:move a done && corepack pnpm -s idea:move b done');
  });
  it('keeps the fix line after the per-slug lines in --next order', () => {
    const rest = ['a: merged but idea not moved to done (m)', staleFixLine(['a']) as string];
    const lines = orderNextLines({ candidates: 'c', blocked: [], summary: [], rest });
    expect(lines.slice(-2)).toEqual(rest);
  });
});
