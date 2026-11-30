import { describe, expect, it } from 'vitest';
import { MAX_FORK_BEHIND } from '../../tools/ci/merge-queue-pure';
import { mqAdd, parseMqArgs, type MqAddArgs, type MqDeps } from '../../tools/ci/mq-add';
import { forkPrecheck } from '../../tools/ci/mq-add-fork-pure';

const mk = (behind: number): { d: MqDeps; calls: string[][]; out: string[] } => {
  const calls: string[][] = [];
  const out: string[] = [];
  return { calls, out, d: { lint: () => 0, pnpm: (a) => { calls.push(a); return 0; }, diff: () => ['tools/ci/x.ts'], ahead: () => 1, behind: () => behind, log: (l) => out.push(l) } };
};
const args = (argv: string[]): MqAddArgs => parseMqArgs(argv) as MqAddArgs;

describe('mq-add fork-distance precheck', () => {
  it('refuses a branch past the limit before queuing, with the rebase command', () => {
    const { d, calls, out } = mk(MAX_FORK_BEHIND + 1);
    expect(mqAdd(args(['worktree-foo', 's']), d)).toBe(8);
    expect(calls).toEqual([]);
    expect(out).toHaveLength(1);
    expect(out[0]).toContain('merge main first');
    expect(out[0]).toContain('git merge main');
  });
  it('accepts a branch exactly at the limit', () => {
    const { d, calls } = mk(MAX_FORK_BEHIND);
    expect(mqAdd(args(['worktree-foo', 's']), d)).toBe(0);
    expect(calls[0]).toEqual(['merge:queue', 'worktree-foo', 's']);
  });
  it('--allow-stale skips the precheck', () => {
    const { d } = mk(MAX_FORK_BEHIND + 50);
    expect(mqAdd(args(['worktree-foo', 's', '--allow-stale']), d)).toBe(0);
  });
  it('pure helper', () => {
    expect(forkPrecheck('b', 21, false)).toContain('21');
    expect(forkPrecheck('b', 20, false)).toBeUndefined();
    expect(forkPrecheck('b', 99, true)).toBeUndefined();
  });
});
