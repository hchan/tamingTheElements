import { describe, expect, it } from 'vitest';
import { EXIT_DUPLICATE, mqAdd, overlappingTests, parseMqArgs, type MqAddArgs, type MqDeps } from '../../tools/ci/mq-add';

const mk = (extra: Partial<MqDeps>, diff: string[] = ['tests/repo/a.test.ts']): { d: MqDeps; calls: string[][]; out: string[] } => {
  const calls: string[][] = [];
  const out: string[] = [];
  return { calls, out, d: { lint: () => 0, pnpm: (a) => { calls.push(a); return 0; }, diff: () => diff, ahead: () => 1, log: (l) => out.push(l), ...extra } };
};
const args = (argv: string[]): MqAddArgs => parseMqArgs(argv) as MqAddArgs;

describe('mq-add duplicate guards', () => {
  it('refuses an already-merged slug with rc 72', () => {
    const { d, calls, out } = mk({ slugMerged: (s) => s === 'foo' });
    expect(mqAdd(args(['worktree-foo', 's']), d)).toBe(EXIT_DUPLICATE);
    expect(calls).toEqual([]);
    expect(out[0]).toContain('already merged');
  });
  it('refuses overlapping test files with another queued branch', () => {
    const { d, calls, out } = mk({ queuedOthers: () => [{ branch: 'other', files: ['tests/repo/a.test.ts'] }] });
    expect(mqAdd(args(['worktree-foo', 's']), d)).toBe(EXIT_DUPLICATE);
    expect(calls).toEqual([]);
    expect(out[0]).toContain('overlap queued other');
  });
  it('accepts a distinct branch', () => {
    const { d, calls } = mk({ slugMerged: () => false, queuedOthers: () => [{ branch: 'other', files: ['tests/repo/b.test.ts', 'src/x.ts'] }] });
    expect(mqAdd(args(['worktree-foo', 's']), d)).toBe(0);
    expect(calls[0]).toEqual(['merge:queue', 'worktree-foo', 's']);
  });
  it('--allow-dup overrides both', () => {
    const { d } = mk({ slugMerged: () => true, queuedOthers: () => [{ branch: 'o', files: ['tests/repo/a.test.ts'] }] });
    expect(mqAdd(args(['worktree-foo', 's', '--allow-dup']), d)).toBe(0);
  });
  it('overlap ignores non-test files', () => {
    expect(overlappingTests(['src/a.ts', 'tests/x.ts'], ['src/a.ts', 'tests/x.ts'])).toEqual(['tests/x.ts']);
  });
});
