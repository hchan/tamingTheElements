import { describe, expect, it } from 'vitest';
import { mqAdd, parseMqArgs, type MqDeps } from '../../tools/ci/mq-add';

function run(argv: string[], frozen: boolean): { rc: number; logs: string[]; warns: string[] } {
  const logs: string[] = [];
  const warns: string[] = [];
  const deps: MqDeps = {
    lint: () => 0,
    pnpm: () => 0,
    diff: () => ['tools/ci/x.ts'],
    ahead: () => 1,
    log: (l) => { logs.push(l); },
    warn: (l) => { warns.push(l); },
    frozen: () => frozen,
  };
  const args = parseMqArgs(['worktree-b', 'subj', ...argv]);
  if (!args) throw new Error('bad args');
  return { rc: mqAdd(args, deps), logs, warns };
}

describe('mq-add freeze warning', () => {
  it('warns when frozen and the row has no --fix', () => {
    const r = run([], true);
    expect(r.warns).toHaveLength(1);
    expect(r.warns[0]).toContain('--fix');
    expect(r.warns[0]).toContain('freeze');
  });
  it('is silent when frozen with --fix', () => {
    expect(run(['--fix'], true).warns).toEqual([]);
  });
  it('is silent when not frozen', () => {
    expect(run([], false).warns).toEqual([]);
  });
  it('keeps the exit code and queued line in all cases', () => {
    for (const [argv, frozen] of [[[], true], [['--fix'], true], [[], false]] as [string[], boolean][]) {
      const r = run(argv, frozen);
      expect(r.rc).toBe(0);
      expect(r.logs).toContain('queued worktree-b');
    }
  });
});
