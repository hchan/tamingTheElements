import { describe, expect, it } from 'vitest';
import { isLinkedWorktree, realPcDeps, type GitRunner } from '../../tools/ci/gate-pc';

const fake = (o: { status?: number | null; stdout?: string; error?: Error }): GitRunner => () => ({ status: o.status ?? 0, stdout: o.stdout ?? '', ...(o.error ? { error: o.error } : {}) });

describe('gate-pc git failures are explicit', () => {
  it('realPcDeps throws on a non-zero git status', () => {
    expect(() => realPcDeps('.', {}, fake({ status: 128, stdout: 'abc\n' }))).toThrow(/git rev-parse HEAD failed/);
  });
  it('realPcDeps throws on a spawn error', () => {
    expect(() => realPcDeps('.', {}, fake({ status: null, error: new Error('ENOENT') }))).toThrow(/git rev-parse HEAD failed/);
  });
  it('realPcDeps throws on empty output', () => {
    expect(() => realPcDeps('.', {}, fake({ stdout: '\n' }))).toThrow(/empty/);
  });
  it('realPcDeps keeps a good sha', () => {
    expect(realPcDeps('.', {}, fake({ stdout: 'abc123\n' })).sha).toBe('abc123');
  });
  it('isLinkedWorktree throws when git fails', () => {
    expect(() => isLinkedWorktree('.', fake({ status: 128 }))).toThrow(/git rev-parse/);
  });
  it('isLinkedWorktree still compares dirs on success', () => {
    const run: GitRunner = (_r, args) => ({ status: 0, stdout: args[2] === '--git-dir' ? '/a/.git/worktrees/x\n' : '/a/.git\n' });
    expect(isLinkedWorktree('.', run)).toBe(true);
  });
});
