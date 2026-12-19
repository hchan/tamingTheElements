import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { markMergedNotes, MERGED_MARK } from '../../tools/ci/coord-ready-notes';
import { coordDir, showCoord } from '../../tools/ci/coord-state';

const note = (b: string): string => `- s | size:S | files: | shared: | sim:no | probe:\n  note: rc 8 base is more than 100 commits behind main; resolve against current main and requeue branch ${b} ("x")`;

describe('markMergedNotes', () => {
  it('marks a note whose branch is an ancestor of main', () => {
    const out = markMergedNotes(note('wt-a'), (b) => b === 'wt-a');
    expect(out).toContain(`("x")${MERGED_MARK}`);
  });
  it('keeps the note when the branch is not merged or the check throws', () => {
    expect(markMergedNotes(note('wt-b'), () => false)).toBe(note('wt-b'));
    expect(markMergedNotes(note('wt-b'), () => { throw new Error('unknown'); })).toBe(note('wt-b'));
  });
  it('is idempotent, and leaves non-note lines alone', () => {
    const once = markMergedNotes(note('wt-a'), () => true);
    expect(markMergedNotes(once, () => true)).toBe(once);
    expect(markMergedNotes('- requeue branch z', () => true)).toBe('- requeue branch z');
  });
  it('showCoord marks merged notes in the ready.md block only', () => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    const common = mkdtempSync(join(resolve('.scratch'), 'ready-notes-'));
    try {
      mkdirSync(coordDir(common), { recursive: true });
      writeFileSync(join(coordDir(common), 'ready.md'), `${note('wt-a')}\n`);
      writeFileSync(join(coordDir(common), 'queue.md'), `${note('wt-a')}\n`);
      const out = showCoord(common, 0, join(common, 'none.json'), () => '', (b) => b === 'wt-a');
      expect(out.split('== ready.md ==')[1]?.split('== pc runs ==')[0]).toContain(MERGED_MARK);
      expect(out.split('== queue.md ==')[1]?.split('== live.md ==')[0]).not.toContain(MERGED_MARK);
    } finally {
      rmSync(common, { recursive: true, force: true });
    }
  });
});
