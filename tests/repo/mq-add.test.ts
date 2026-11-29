import { describe, expect, it } from 'vitest';
import { mqAdd, parseMqArgs, scratchPaths, type MqAddArgs, type MqDeps } from '../../tools/ci/mq-add';

const mk = (rc: number, diff: string[] = []): { d: MqDeps; calls: string[][]; out: string[] } => {
  const calls: string[][] = [];
  const out: string[] = [];
  return { calls, out, d: { pnpm: (a) => { calls.push(a); return a[0] === 'merge:queue' ? rc : 0; }, diff: () => diff, log: (l) => out.push(l) } };
};
const args = (argv: string[]): MqAddArgs => parseMqArgs(argv) as MqAddArgs;

describe('mq-add', () => {
  it('parses slug default and flags', () => {
    expect(args(['worktree-foo', 'Merge foo (foo)', '--fix', '--files', 'a.ts,b.ts'])).toMatchObject({ branch: 'worktree-foo', slug: 'foo', files: ['a.ts', 'b.ts'], passthrough: ['--fix'] });
    expect(parseMqArgs(['only-one'])).toBeUndefined();
  });
  it('detects .scratch paths', () => {
    expect(scratchPaths(['src/a.ts', '.scratch/x/y.md', 'sub/.scratch/z'])).toEqual(['.scratch/x/y.md', 'sub/.scratch/z']);
  });
  it('refuses .scratch files without queueing', () => {
    const { d, calls, out } = mk(0, ['.scratch/wp/notes.md']);
    expect(mqAdd(args(['b', 's']), d)).toBe(2);
    expect(calls).toEqual([]);
    expect(out[0]).toContain('refused');
  });
  it('prints queued and rc, releases the claim on rc 0', () => {
    const { d, calls, out } = mk(0);
    expect(mqAdd(args(['worktree-foo', 's']), d)).toBe(0);
    expect(out.slice(0, 2)).toEqual(['queued worktree-foo', 'rc 0']);
    expect(calls[1]).toEqual(['pool:check', '--release', 'foo']);
  });
  it('keeps the claim on a non-zero rc', () => {
    const { d, calls, out } = mk(6);
    expect(mqAdd(args(['b', 's']), d)).toBe(6);
    expect(out).toContain('rc 6');
    expect(calls).toHaveLength(1);
  });
});
