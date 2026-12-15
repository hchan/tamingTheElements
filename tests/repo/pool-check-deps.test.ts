import { describe, expect, it } from 'vitest';
import { blockerDeps, progressBlocked } from '../../tools/ci/pool-check-deps';

const fm = (blockedBy: string): string => `---\nstatus: idea\nblocked-by: ${blockedBy}\n---\nbody\n`;

describe('blockerDeps', () => {
  it('returns every slug of a pure slug list, ignoring parenthesised notes', () => {
    expect(blockerDeps(fm('alpha-one, beta-two (note here)'), () => false)).toEqual(['alpha-one', 'beta-two']);
  });
  it('keeps only existing ideas beside free text', () => {
    const isIdea = (s: string): boolean => s === 'real-idea';
    expect(blockerDeps(fm('owner real-idea'), isIdea)).toEqual(['real-idea']);
    expect(blockerDeps(fm('owner approval'), isIdea)).toEqual([]);
  });
  it('returns nothing without a blocked-by or for none', () => {
    expect(blockerDeps('---\nstatus: idea\n---\n', () => true)).toEqual([]);
    expect(blockerDeps(fm('none'), () => true)).toEqual([]);
  });
});

describe('progressBlocked', () => {
  it('reads a Blocked: line from the last Progress section', () => {
    const t = '# T\n## Progress\n- 2026-12-01 Blocked: waits for PC\n';
    expect(progressBlocked(t)).toBe('2026-12-01 Blocked: waits for PC');
  });
  it('a later Progress section without a note clears it', () => {
    const t = '## Progress\n- Blocked: old\n## Progress\n- working\n';
    expect(progressBlocked(t)).toBeUndefined();
  });
  it('is undefined without a Progress section and truncates to 100 chars', () => {
    expect(progressBlocked('Blocked: nope\n')).toBeUndefined();
    expect(progressBlocked(`## Progress\nBlocked: ${'x'.repeat(200)}\n`)?.length).toBe(100);
  });
});
