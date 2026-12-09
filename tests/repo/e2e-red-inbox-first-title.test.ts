import { describe, expect, it } from 'vitest';
import { firstTitle, TITLE_MAX, type RedRow } from '../../tools/ci/e2e-red-inbox';

const row = (o: Partial<RedRow>): RedRow => ({ at: 'T', sha: 's', branch: 'b', lane: 'short', machine: 'pc', code: 1, files: ['a.spec.ts:4'], worktree: 'w', ...o });

describe('firstTitle (e2e-red-inbox-first-title)', () => {
  it('gives an empty string when titles is missing or empty', () => {
    expect(firstTitle(row({}))).toBe('');
    expect(firstTitle(row({ titles: [] }))).toBe('');
  });
  it('collapses runs of spaces and newlines into one space and trims', () => {
    expect(firstTitle(row({ titles: ['  menu \n\n  opens\t fast  \n'] }))).toBe('menu opens fast');
  });
  it('uses only the first title', () => {
    expect(firstTitle(row({ titles: ['one', 'two'] }))).toBe('one');
  });
  it('leaves a title of exactly TITLE_MAX chars unchanged', () => {
    const t = 'a'.repeat(TITLE_MAX);
    expect(TITLE_MAX).toBe(80);
    expect(firstTitle(row({ titles: [t] }))).toBe(t);
  });
  it('cuts a title of TITLE_MAX + 1 chars to TITLE_MAX - 3 chars plus an ellipsis', () => {
    const out = firstTitle(row({ titles: ['b'.repeat(TITLE_MAX + 1)] }));
    expect(out).toBe(`${'b'.repeat(TITLE_MAX - 3)}...`);
    expect(out).toHaveLength(TITLE_MAX);
  });
  it('measures length after whitespace is collapsed', () => {
    const t = `${'c'.repeat(TITLE_MAX - 1)}  \n`;
    expect(firstTitle(row({ titles: [t] }))).toBe('c'.repeat(TITLE_MAX - 1));
  });
});
