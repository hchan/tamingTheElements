import { describe, expect, it } from 'vitest';
import { EXIT_SLUG_MISMATCH, mqAdd, parseMqArgs, type MqAddArgs, type MqDeps } from '../../tools/ci/mq-add';
import { deriveWpId } from '../../tools/ci/mq-wp-id-pure';

const mk = (diff: string[], merged: string[] = []): { d: MqDeps; calls: string[][]; out: string[] } => {
  const calls: string[][] = [];
  const out: string[] = [];
  return { calls, out, d: { lint: () => 0, pnpm: (a) => { calls.push(a); return 0; }, diff: () => diff, ahead: () => 1, slugMerged: (s) => merged.includes(s), log: (l) => out.push(l) } };
};
const args = (argv: string[]): MqAddArgs => parseMqArgs(argv) as MqAddArgs;
const done = ['ideas/done/real-slug.md', 'tools/ci/x.ts'];

describe('mq-add derives the WP id from the closed idea', () => {
  it('uses the closed idea slug for the claim release instead of the branch name', () => {
    const { d, calls } = mk(done);
    expect(mqAdd(args(['worktree-agent-abc', 's']), d)).toBe(0);
    expect(calls[1]).toEqual(['pool:check', '--release', 'real-slug']);
  });
  it('checks the derived slug against ideas/done on main', () => {
    const { d, out } = mk(done, ['real-slug']);
    expect(mqAdd(args(['worktree-agent-abc', 's']), d)).toBe(72);
    expect(out[0]).toContain('slug real-slug is already merged');
  });
  it('refuses an explicit --slug that differs from the closed idea with rc 73', () => {
    const { d, calls, out } = mk(done);
    expect(mqAdd(args(['worktree-b', 's', '--slug', 'other']), d)).toBe(EXIT_SLUG_MISMATCH);
    expect(calls).toEqual([]);
    expect(out[0]).toContain('does not match');
  });
  it('accepts a matching --slug and falls back to the branch name when no idea is closed', () => {
    expect(mqAdd(args(['worktree-b', 's', '--slug', 'real-slug']), mk(done).d)).toBe(0);
    expect(deriveWpId(undefined, 'b', ['src/a.ts'])).toEqual({ slug: 'b' });
    expect(deriveWpId(undefined, 'b', ['ideas/done/a.md', 'ideas/done/c.md'])).toEqual({ slug: 'b' });
    expect(deriveWpId('x', 'b', ['src/a.ts'])).toEqual({ slug: 'x' });
  });
  it('--allow-dup overrides the mismatch', () => {
    expect(mqAdd(args(['worktree-b', 's', '--slug', 'other', '--allow-dup']), mk(done).d)).toBe(0);
  });
});
