import { describe, expect, it } from 'vitest';
import { isDocsOnlyPaths, nextRow } from '../../tools/ci/mq-runner-pure';

const docs = new Set(['d1', 'd2']);
const isDocs = (b: string): boolean => docs.has(b);

describe('mq runner docs lane', () => {
  it('classifies docs-only path lists', () => {
    expect(isDocsOnlyPaths(['docs/A.md', 'ideas/brainstorm/x.md'])).toBe(true);
    expect(isDocsOnlyPaths(['docs/A.md', 'src/x.ts'])).toBe(false);
    expect(isDocsOnlyPaths(['docs/img.png'])).toBe(false);
    expect(isDocsOnlyPaths(['README.md'])).toBe(false);
    expect(isDocsOnlyPaths([])).toBe(false);
  });
  it('a docs-only row jumps ahead of a slow row', () => {
    expect(nextRow(['slow\ts', 'd1\ts'], false, isDocs)).toBe('d1\ts');
  });
  it('a fix row beats a docs-only row', () => {
    expect(nextRow(['d1\ts', 'slow\ts', 'fx\ts\t--fix'], false, isDocs)).toBe('fx\ts\t--fix');
  });
  it('first docs-only row wins, else head, and the classifier is lazy', () => {
    const seen: string[] = [];
    expect(nextRow(['a\ts', 'd2\ts', 'd1\ts'], false, (b) => (seen.push(b), isDocs(b)))).toBe('d2\ts');
    expect(seen).toEqual(['a', 'd2']);
    expect(nextRow(['a\ts', 'b\ts'], false, isDocs)).toBe('a\ts');
  });
  it('frozen gate runs only fix rows and never classifies', () => {
    expect(nextRow(['d1\ts'], true, () => { throw new Error('io'); })).toBeUndefined();
  });
  it('without a classifier the head runs', () => {
    expect(nextRow(['a\ts', 'd1\ts'], false)).toBe('a\ts');
  });
});
