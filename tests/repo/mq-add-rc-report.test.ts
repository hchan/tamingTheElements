import { describe, expect, it } from 'vitest';
import { mqAdd, parseMqArgs, type MqAddArgs, type MqDeps } from '../../tools/ci/mq-add';
import { findResult, rcMeaning, rcReport } from '../../tools/ci/mq-wait-pure';

const args = (argv: string[]): MqAddArgs => parseMqArgs(argv) as MqAddArgs;
const mk = (rc: number, extra: Partial<MqDeps> = {}): { d: MqDeps; out: string[]; reads: { n: number } } => {
  const out: string[] = [];
  const reads = { n: 0 };
  return { out, reads, d: { lint: () => 0, pnpm: () => rc, diff: () => [], ahead: () => 1, log: (l) => out.push(l), ...extra } };
};

describe('mq-add rc report', () => {
  it('maps rc to plain meaning', () => {
    expect(rcMeaning(0)).toBe('merged');
    expect(rcMeaning(4)).toBe('conflict');
    expect(rcMeaning(8)).toBe('behind main');
  });
  it('direct merge prints its own exit code with meaning and never waits on the runner log', () => {
    const { d, out } = mk(8, {
      enqueueAndWait: () => { throw new Error('runner wait must be skipped'); },
    });
    expect(mqAdd(args(['b', 's']), d)).toBe(8);
    expect(out.slice(0, 3)).toEqual(['queued b', 'rc 8', 'merge:queue rc=8 (behind main)']);
  });
  it('rc 8 prints the fork distance, limit and the merge-main fix', () => {
    const { d, out } = mk(8, { behind: () => 37 });
    expect(mqAdd(args(['b', 's', '--allow-stale']), d)).toBe(8);
    const line = out.find((l) => l.startsWith('rc 8 reason')) ?? '';
    expect(line).toContain('fork distance 37 > limit 20');
    expect(line).toContain('merge main into the branch');
  });
  it('other rcs print no reason line', () => {
    const { d, out } = mk(4, { behind: () => 37 });
    mqAdd(args(['b', 's']), d);
    expect(out.some((l) => l.includes('reason'))).toBe(false);
  });
  it('--wait (background runner) prints the runner line with meaning', () => {
    const log = 'mq: other rc=0\nmq: b rc=4\n';
    const { d, out } = mk(0, { enqueueAndWait: (b) => findResult(log, b) });
    expect(mqAdd(args(['b', 's', '--wait']), d)).toBe(4);
    expect(out).toContain('mq: b rc=4 (conflict)');
  });
  it('timeout note when the runner is not done', () => {
    expect(rcReport('b', undefined)).toBe('queued b, runner not done');
  });
});
