import { describe, expect, it } from 'vitest';
import { retrySilentRevert } from '../../tools/ci/mq-auto-merge-main';

describe('mq-runner rc 20 retry', () => {
  it('merges main on the first rc 20 and requeues; a second rc 20 for the branch does not', () => {
    const merged: string[] = [];
    const deps = { worktreeOf: (b: string) => `/wt/${b}`, mergeMain: (wt: string) => (merged.push(wt), true) };
    const retried = new Set<string>();
    expect(retrySilentRevert('mq-a', retried, deps)).toBe(true);
    expect(merged).toEqual(['/wt/mq-a']);
    expect(retrySilentRevert('mq-a', retried, deps)).toBe(false);
    expect(merged).toHaveLength(1);
    expect(retrySilentRevert('mq-b', retried, deps)).toBe(true);
  });
  it('does not requeue when there is no worktree or the merge fails', () => {
    expect(retrySilentRevert('x', new Set(), { worktreeOf: () => undefined, mergeMain: () => true })).toBe(false);
    expect(retrySilentRevert('y', new Set(), { worktreeOf: () => '/w', mergeMain: () => false })).toBe(false);
  });
});
