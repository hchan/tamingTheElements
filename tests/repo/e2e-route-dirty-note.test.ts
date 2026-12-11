import { describe, expect, it } from 'vitest';
import { dirtyWorktreeNote } from '../../tools/ci/e2e-route';

// idea e2e-router-uncommitted-sha-warning: warn (never refuse) when the worktree has tracked changes.
describe('dirtyWorktreeNote', () => {
  it('warns on tracked changes', () => {
    expect(dirtyWorktreeNote(' M src/a.ts\n')).toMatch(/uncommitted changes.*commit first for proof/);
    expect(dirtyWorktreeNote('A  src/b.ts\n?? x.txt\n')).toMatch(/uncommitted changes.*commit first for proof/);
    expect(dirtyWorktreeNote('A  src/b.ts\n?? x.txt\n')).toBe(dirtyWorktreeNote(' M src/a.ts\n'));
  });
  it('is silent when clean', () => {
    expect(dirtyWorktreeNote('')).toBeUndefined();
  });
  it('ignores untracked-only and .scratch', () => {
    expect(dirtyWorktreeNote('?? new.ts\n?? .scratch/x\n')).toBeUndefined();
    expect(dirtyWorktreeNote(' M .scratch/log.txt\n')).toBeUndefined();
  });
  it('still warns when a real change sits next to a .scratch line', () => {
    expect(dirtyWorktreeNote(' M .scratch/log.txt\n M src/a.ts\n')).toMatch(/uncommitted changes.*commit first for proof/);
  });
});
