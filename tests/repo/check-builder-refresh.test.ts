import { describe, expect, it } from 'vitest';
import { refreshBase, type RefreshDeps } from '../../tools/ci/check-builder-refresh';

const deps = (o: Partial<RefreshDeps> & { log?: string[] } = {}): RefreshDeps => ({
  dirty: () => false,
  merge: () => { o.log?.push('merge'); return true; },
  conflictFiles: () => ['src/a.ts'],
  abort: () => { o.log?.push('abort'); },
  ...o,
});

describe('check:builder base refresh', () => {
  it('merges main when a clean tree is behind', () => {
    const log: string[] = [];
    const r = refreshBase(5, false, deps({ log }));
    expect(log).toEqual(['merge']);
    expect(r?.rc).toBeUndefined();
    expect(r?.message).toContain('merged main');
  });
  it('does nothing when fresh, unmeasured, opted out or dirty', () => {
    const log: string[] = [];
    expect(refreshBase(0, false, deps({ log }))).toBeUndefined();
    expect(refreshBase(undefined, false, deps({ log }))).toBeUndefined();
    expect(refreshBase(3, true, deps({ log }))).toBeUndefined();
    expect(refreshBase(3, false, deps({ log, dirty: () => true }))).toBeUndefined();
    expect(log).toEqual([]);
  });
  it('aborts and exits 9 naming the files on a conflict (overlapping files are never waved through)', () => {
    const log: string[] = [];
    const r = refreshBase(2, false, deps({ log, merge: () => { log.push('merge'); return false; } }));
    expect(log).toEqual(['merge', 'abort']);
    expect(r?.rc).toBe(9);
    expect(r?.message).toContain('src/a.ts');
  });
});
