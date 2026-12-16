import { describe, expect, it } from 'vitest';
import { ideaShipsWithWorkNote } from '../../tools/ci/merge-queue-idea-note';

const NOTE = 'merge:queue: note: ideas/brainstorm/foo-bar.md ships with its work; move it to ideas/done';

describe('ideaShipsWithWorkNote', () => {
  it('notes an added brainstorm idea shipped with non-ideas files', () => {
    expect(ideaShipsWithWorkNote('Add thing (foo-bar)', ['ideas/brainstorm/foo-bar.md'], ['ideas/brainstorm/foo-bar.md', 'tools/x.ts'])).toBe(NOTE);
  });
  it('is silent for an idea-only filing', () => {
    expect(ideaShipsWithWorkNote('File idea (foo-bar)', ['ideas/brainstorm/foo-bar.md'], ['ideas/brainstorm/foo-bar.md'])).toBeUndefined();
  });
  it('is silent when the subject names another slug or none', () => {
    expect(ideaShipsWithWorkNote('Add thing (other)', ['ideas/brainstorm/foo-bar.md'], ['tools/x.ts'])).toBeUndefined();
    expect(ideaShipsWithWorkNote('Add thing', ['ideas/brainstorm/foo-bar.md'], ['tools/x.ts'])).toBeUndefined();
  });
  it('is silent when the idea was not added by the branch', () => {
    expect(ideaShipsWithWorkNote('Add thing (foo-bar)', [], ['tools/x.ts'])).toBeUndefined();
  });
});
