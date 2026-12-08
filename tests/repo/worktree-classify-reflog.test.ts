import { describe, expect, it } from 'vitest';
import { ORPHAN_REGENERABLE, orphanRemovable, reflogHasNoCommits } from '../../tools/dev/worktree-classify';

const Z = '0'.repeat(40);
const A = 'a'.repeat(40);
const B = 'b'.repeat(40);
const line = (from: string, to: string, msg: string): string =>
  `${from} ${to} Dev <dev@example.invalid> 1764547200 +0000\t${msg}`;

describe('reflogHasNoCommits', () => {
  it('is false when a plain commit entry exists', () => {
    const text = [line(Z, A, 'branch: Created from main'), line(A, B, 'commit: x')].join('\n') + '\n';
    expect(reflogHasNoCommits(text)).toBe(false);
  });
  it('is false for an initial commit entry', () => {
    expect(reflogHasNoCommits(line(Z, A, 'commit (initial): first') + '\n')).toBe(false);
  });
  it('is true when only branch-created entries exist', () => {
    const text = [line(Z, A, 'branch: Created from HEAD'), line(A, A, 'branch: Created from main')].join('\n') + '\n';
    expect(reflogHasNoCommits(text)).toBe(true);
  });
  it('is true for empty text', () => {
    expect(reflogHasNoCommits('')).toBe(true);
  });
});

describe('orphanRemovable', () => {
  it('is true for an empty dir', () => {
    expect(orphanRemovable([])).toBe(true);
  });
  it('is true when every entry is regenerable', () => {
    const first = [...ORPHAN_REGENERABLE][0] as string;
    expect(orphanRemovable([first])).toBe(true);
    expect(orphanRemovable([...ORPHAN_REGENERABLE])).toBe(true);
  });
  it('is false with an unknown entry', () => {
    expect(orphanRemovable(['node_modules', 'notes.md'])).toBe(false);
  });
});
