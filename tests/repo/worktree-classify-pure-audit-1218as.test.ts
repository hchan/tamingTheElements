import { describe, expect, it } from 'vitest';
import {
  firstReflogEntryMs, harvestIdeas, lastReflogEntryMs, orphanRemovable, queuedBranches, reflogHasNoCommits, splitStatus, totalsByClass,
} from '../../tools/dev/worktree-classify';

const line = (t: number, msg: string): string => `aaa bbb A U <a@b.c> ${String(t)} +0000\t${msg}`;

describe('worktree-classify pure helpers mutation audit', () => {
  it('reflog times: last, first, empty, zero epoch', () => {
    {
      const text = `${line(100, 'commit: a')}\n${line(200, 'commit: b')}\n\n`;
      expect(lastReflogEntryMs(text)).toBe(200_000);
      expect(firstReflogEntryMs(`\n${text}`)).toBe(100_000);
      expect(lastReflogEntryMs('')).toBeNull();
      expect(firstReflogEntryMs('  \n')).toBeNull();
      expect(lastReflogEntryMs(line(0, 'x'))).toBeNull();
      expect(lastReflogEntryMs('garbage\tx')).toBeNull();
    
    }
    {
      expect(reflogHasNoCommits(line(1, 'branch: Created from main'))).toBe(true);
      expect(reflogHasNoCommits(line(1, 'commit: x'))).toBe(false);
      expect(reflogHasNoCommits(line(1, 'commit (amend): x'))).toBe(false);
      expect(reflogHasNoCommits(line(1, 'commit (initial): x'))).toBe(false);
      expect(reflogHasNoCommits(line(1, 'checkout: moving'))).toBe(true);
    
    }
    {
      expect(orphanRemovable(['.git', 'node_modules', 'dist', '.vite', '.DS_Store'])).toBe(true);
      expect(orphanRemovable(['.git', 'src'])).toBe(false);
      expect(orphanRemovable([])).toBe(true);
    
    }
  });
  it('splitStatus separates tracked and untracked, unquotes, skips short lines', () => {
    {
      const r = splitStatus(' M a.ts\n?? b.ts\nA  c.ts\n?? "d e.ts"\n??\n?? \n');
      expect(r.tracked).toEqual(['a.ts', 'c.ts']);
      expect(r.untracked).toEqual(['b.ts', 'd e.ts']);
    
    }
    {
      const q = '- [ ] one | note\n- [x] two\n- [ ] three extra\n  - [ ] nested\nplain\n';
      expect([...queuedBranches(q)]).toEqual(['one', 'three']);
    
    }
  });
  it('harvestIdeas keeps ideas md not on main', () => {
    {
      const r = harvestIdeas(['ideas/a/x.md', 'ideas/y.md', 'ideas/z.txt', 'docs/ideas/w.md', 'ideas/.md'], (p) => p === 'ideas/y.md');
      expect(r).toEqual(['ideas/a/x.md']);
    
    }
  });
  it('totalsByClass counts, sums gib and counts removable', () => {
    {
      const v = (cls: string, action: string): never => ({ cls, action }) as never;
      const t = totalsByClass([
        { verdict: v('merged', 'remove'), gib: 1.5 },
        { verdict: v('merged', 'keep'), gib: 0.5 },
        { verdict: v('dirty', 'keep'), gib: 2 },
      ]);
      expect(t).toEqual({ merged: { n: 2, gib: 2, removable: 1 }, dirty: { n: 1, gib: 2, removable: 0 } });
    }
  });
});
