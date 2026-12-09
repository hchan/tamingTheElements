import { describe, expect, it } from 'vitest';
import { builtOnBranchIndex, type Git } from '../../tools/ci/pool-done';

const log = (...rows: Array<[string, string]>): string => rows.map(([b, s]) => `${b}\0${s}`).join('\n');
const fake = (out: string): { git: Git; calls: string[][] } => {
  const calls: string[][] = [];
  return { calls, git: (args) => { calls.push(args); return out; } };
};

describe('builtOnBranchIndex', () => {
  it('maps each branch to the slug at the end of its commit subject, with ONE git log call', () => {
    const { git, calls } = fake(log(['worktree-agent-a', 'Fix thing (slug-one)'], ['worktree-agent-b', 'Other (slug-2)']));
    expect([...builtOnBranchIndex('me', git)]).toEqual([['slug-one', 'worktree-agent-a'], ['slug-2', 'worktree-agent-b']]);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain('--branches=worktree-agent-*');
    expect(calls[0]).toContain('--no-merges');
  });

  it('gives an empty index for empty output', () => {
    expect(builtOnBranchIndex('me', fake('').git).size).toBe(0);
  });

  it('gives an empty index (no throw) when git fails', () => {
    const git: Git = () => { throw new Error('boom'); };
    expect(builtOnBranchIndex('me', git).size).toBe(0);
  });

  it('skips the caller own branch', () => {
    const idx = builtOnBranchIndex('worktree-agent-a', fake(log(['worktree-agent-a', 'X (s1)'], ['worktree-agent-b', 'Y (s2)'])).git);
    expect([...idx.keys()]).toEqual(['s2']);
  });

  it('skips filing subjects', () => {
    const idx = builtOnBranchIndex('me', fake(log(['worktree-agent-a', 'File follow-ups (s1)'], ['worktree-agent-b', 'Ideas: more (s2)'], ['worktree-agent-c', 'Real (s3)'])).git);
    expect([...idx.keys()]).toEqual(['s3']);
  });

  it('keeps the first branch when a slug repeats', () => {
    const idx = builtOnBranchIndex('me', fake(log(['worktree-agent-a', 'X (s1)'], ['worktree-agent-b', 'Y (s1)'])).git);
    expect(idx.get('s1')).toBe('worktree-agent-a');
  });

  it('ignores subjects without a trailing (slug), blank lines and rows without a subject', () => {
    const idx = builtOnBranchIndex('me', fake(`${log(['worktree-agent-a', 'No slug here'], ['worktree-agent-b', '(s1) trailing text'], ['worktree-agent-c', 'Bad (Upper)'])}\n\nworktree-agent-d`).git);
    expect(idx.size).toBe(0);
  });

  it('tolerates trailing whitespace after the slug', () => {
    expect(builtOnBranchIndex('me', fake(log(['worktree-agent-a', 'X (s1)  '])).git).get('s1')).toBe('worktree-agent-a');
  });
});
