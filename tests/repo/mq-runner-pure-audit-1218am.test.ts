import { describe, expect, it } from 'vitest';
import { claimSlugsFor, dedupeQueue, isStaleBase, keepsRow, nextRow, refusalSuffix, removeRow, resolveBrief, rewriteQueue, runnerArgsError, upgradeToFix } from '../../tools/ci/mq-runner-pure';

describe('mq-runner-pure mutation audit', () => {
  it('queue ordering: frozen picks first fix row, upgrade rewrites only the named unfixed row, dedupe merges fix', () => {
    const rows = ['a\tsa', 'b\tsb\t--fix', 'c\tsc\t--fix'];
    expect(nextRow(rows, false)).toBe('b\tsb\t--fix');
    expect(nextRow(rows, true)).toBe('b\tsb\t--fix');
    expect(nextRow(['a\tsa'], true)).toBeUndefined();
    expect(upgradeToFix(['a\tsa', 'b\tsb'], 'b', 'new')).toEqual(['a\tsa', 'b\tnew\t--fix']);
    expect(upgradeToFix(['a\tsa', 'b\tsb\t--fix'], 'b', 'x')).toBeUndefined();
    expect(upgradeToFix(['a\tsa'], 'zz', 'x')).toBeUndefined();
    expect(dedupeQueue(['a\t1', '', 'b\t2', 'a\t3\t--fix', 'b\t4'])).toEqual(['a\t3\t--fix', 'b\t2']);
    expect(dedupeQueue(['a\t1\t--fix', 'a\t2'])).toEqual(['a\t1\t--fix']);
  });

  it('keepsRow keeps only 6, 13, 17 and refusalSuffix names reasons; stale only on status 1', () => {
    for (const rc of [6, 13, 17]) expect(keepsRow(rc)).toBe(true);
    for (const rc of [0, 4, 5, 7, 8, 12, 14]) expect(keepsRow(rc)).toBe(false);
    expect(isStaleBase(1)).toBe(true);
    expect(isStaleBase(0)).toBe(false);
    expect(isStaleBase(128)).toBe(false);
    expect(isStaleBase(null)).toBe(false);
    expect(refusalSuffix(4)).toBe(' why: merge aborted on conflicts');
    expect(refusalSuffix(8)).toMatch(/^ why: stale fork: merge:queue refuses a base more than \d+ first-parent commits behind main/);
    expect(refusalSuffix(0)).toBe('');
    expect(refusalSuffix(99)).toBe('');
  });

  it('claim slugs and resolve brief', () => {
    expect(claimSlugsFor('br', 'Merge x (wp-1)')).toEqual(['br', 'wp-1']);
    expect(claimSlugsFor('wp-1', 'Merge x (wp-1)')).toEqual(['wp-1']);
    expect(claimSlugsFor('br', 'Merge x (wp-1) tail')).toEqual(['br']);
    const b = resolveBrief('feat/x', 'subj', 4, '', 'T1');
    expect(b).toBe('- resolve-feat-x | size:S | files: | shared: | sim:no | probe:\n  note: rc 4 merge aborted on conflicts (first at T1); resolve against current main and requeue branch feat/x ("subj")\n');
    expect(resolveBrief('feat/x', 's', 4, '- resolve-feat-x | size:S\n')).toBe('');
    expect(resolveBrief('feat/x', 's', 4, '- resolve-feat-xy | size:S\n')).not.toBe('');
    expect(resolveBrief('b', 's', 6, '')).toBe('');
    expect(resolveBrief('b', 's', 4, '')).not.toContain('first at');
  });

  it('rewriteQueue retries on growth, removeRow and arg errors', () => {
    let file = 'a\n';
    let grow = 2;
    const writes: string[] = [];
    const io = {
      read: () => file,
      size: () => (grow-- > 0 ? Buffer.byteLength(file) + 3 : Buffer.byteLength(file)),
      writeTmp: (t: string) => writes.push(t),
      commit: () => {
        file = writes[writes.length - 1] as string;
      },
    };
    expect(rewriteQueue(io, (s) => s + 'b\n')).toBe(true);
    expect(writes).toHaveLength(3);
    expect(file).toBe('a\nb\n');
    expect(rewriteQueue(io, (s) => s)).toBe(false);
    grow = 99;
    expect(rewriteQueue(io, (s) => s + 'c\n', 3)).toBe(false);
    expect(file).toBe('a\nb\n');
    expect(removeRow('a\n\nb\nc\n', 'b')).toBe('a\nc\n');
    expect(runnerArgsError(['q'])).toBeUndefined();
    expect(runnerArgsError([])).toBeUndefined();
    expect(runnerArgsError(['q', 'r'])).toContain('at most one queue file, got 2');
    expect(runnerArgsError(['-x'])).toContain('unknown flag -x');
  });
});
