import { describe, expect, it } from 'vitest';
import { noteOnlyDone } from '../../tools/ci/mq-add';

describe('noteOnlyDone', () => {
  it('is false for no files', () => {
    expect(noteOnlyDone([])).toBe(false);
  });
  it('is true for one ideas/done path', () => {
    expect(noteOnlyDone(['ideas/done/a.md'])).toBe(true);
  });
  it('is true for several ideas/done paths', () => {
    expect(noteOnlyDone(['ideas/done/a.md', 'ideas/done/b.md'])).toBe(true);
  });
  it('is false when any path is outside ideas/done', () => {
    expect(noteOnlyDone(['ideas/done/a.md', 'src/x.ts'])).toBe(false);
  });
  it('is false for a sibling ideas folder', () => {
    expect(noteOnlyDone(['ideas/todo/a.md'])).toBe(false);
  });
  it('matches a prefix, not a substring', () => {
    expect(noteOnlyDone(['xideas/done/a.md'])).toBe(false);
  });
});
