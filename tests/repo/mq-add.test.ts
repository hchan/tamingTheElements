import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { skipLine } from '../../tools/ci/mq-runner-pure';
import { findResult, waitForResult } from '../../tools/ci/mq-wait-pure';
import { EXIT_HEAD_NOT_MAIN, EXIT_IDENTICAL, EXIT_LINT, EXIT_NOTE_ONLY, EXIT_NO_COMMITS, EXIT_SCRATCH, lintBranchFiles, mqAdd, parseMqArgs, scratchPaths, type LintIo, type MqAddArgs, type MqDeps } from '../../tools/ci/mq-add';

describe('lintBranchFiles lints the branch content, not main', () => {
  const mkIo = (wt: string | undefined): { io: LintIo; runs: { args: string[]; cwd?: string; input?: string }[] } => {
    const runs: { args: string[]; cwd?: string; input?: string }[] = [];
    const io: LintIo = {
      worktree: () => wt,
      // main's copy is red, the branch's is clean: only a lint with no cwd and no stdin (main's files) fails.
      eslint: (args, cwd, input) => { runs.push({ args, cwd, input }); return cwd === undefined && input === undefined ? 1 : 0; },
      show: (b, f) => `// ${b}:${f}\n`,
    };
    return { io, runs };
  };
  it('runs eslint in the branch worktree when one exists', () => {
    const { io, runs } = mkIo('/wt/b');
    expect(lintBranchFiles(['a.ts'], 'b', io)).toBe(0);
    expect(runs).toEqual([{ args: ['--no-warn-ignored', 'a.ts'], cwd: '/wt/b', input: undefined }]);
  });
  it('lints git show content on stdin when there is no worktree', () => {
    const { io, runs } = mkIo(undefined);
    expect(lintBranchFiles(['a.ts', 'b.ts'], 'br', io)).toBe(0);
    expect(runs.map((r) => [r.args.slice(-1)[0], r.input])).toEqual([['a.ts', '// br:a.ts\n'], ['b.ts', '// br:b.ts\n']]);
  });
  it('fails when the branch content is red', () => {
    const io: LintIo = { worktree: () => undefined, eslint: () => 1, show: () => 'x' };
    expect(lintBranchFiles(['a.ts'], 'br', io)).toBe(1);
  });
});

const mk = (rc: number, diff: string[] = [], ahead = 1, lintRc = 0): { d: MqDeps; calls: string[][]; out: string[] } => {
  const calls: string[][] = [];
  const out: string[] = [];
  return { calls, out, d: { lint: () => lintRc, pnpm: (a) => { calls.push(a); return a[0] === 'merge:queue' ? rc : 0; }, diff: () => diff, ahead: () => ahead, log: (l) => out.push(l) } };
};
const args = (argv: string[]): MqAddArgs => parseMqArgs(argv) as MqAddArgs;

describe('mq-add 0-ahead status file', () => {
  const run = (merged: boolean): string[] => {
    const wrote: string[] = [];
    const { d } = mk(0, [], 0);
    d.zeroAheadFacts = () => ({ branchSha: 'aaa', mainSha: 'bbb', mergedIntoMain: merged });
    d.writeStatus = (b, t) => wrote.push(`${b}|${t}`);
    expect(mqAdd(args(['b', 's']), d)).toBe(EXIT_NO_COMMITS);
    return wrote;
  };
  it('records merged with shas', () => { expect(run(true)).toEqual(['b|merged b branch=aaa main=bbb\n']); });
  it('records empty with shas', () => { expect(run(false)).toEqual(['b|empty b branch=aaa main=bbb\n']); });
});

describe('mq-add', () => {
  it('refuses a branch 0 commits ahead of main with rc 69', () => {
    const { d, calls, out } = mk(0, [], 0);
    expect(mqAdd(args(['b', 's']), d)).toBe(EXIT_NO_COMMITS);
    expect(calls).toEqual([]);
    expect(out).toEqual([skipLine('b'), 'refused b: 0 commits ahead of main, commit first']);
  });
  it('runner skip line is shared and logged', () => {
    expect(skipLine('b')).toBe('mq: skip b (0 ahead or missing)');
    expect(readFileSync('tools/ci/mq-runner.ts', 'utf8')).toContain('RUNNER_LOG');
  });
  it('parses slug default and flags', () => {
    expect(args(['worktree-foo', 'Merge foo (foo)', '--fix', '--files', 'a.ts,b.ts'])).toMatchObject({ branch: 'worktree-foo', slug: 'foo', files: ['a.ts', 'b.ts'], passthrough: ['--fix'] });
    expect(parseMqArgs(['only-one'])).toBeUndefined();
  });
  it('detects .scratch paths', () => {
    expect(scratchPaths(['src/a.ts', '.scratch/x/y.md', 'sub/.scratch/z'])).toEqual(['.scratch/x/y.md', 'sub/.scratch/z']);
  });
  it('refuses .scratch files without queueing', () => {
    const { d, calls, out } = mk(0, ['.scratch/wp/notes.md']);
    expect(mqAdd(args(['b', 's']), d)).toBe(EXIT_SCRATCH);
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
  it('refuses a branch whose changed files fail eslint with rc 70', () => {
    const { d, calls, out } = mk(0, ['tools/ci/x.ts'], 1, 1);
    expect(mqAdd(args(['b', 's']), d)).toBe(EXIT_LINT);
    expect(calls).toEqual([]);
    expect(out[0]).toContain('eslint failed');
  });
  it('queues a lint-clean branch', () => {
    const { d, calls } = mk(0, ['tools/ci/x.ts'], 1, 0);
    expect(mqAdd(args(['b', 's']), d)).toBe(0);
    expect(calls[0]?.[0]).toBe('merge:queue');
  });
  it('refuses a note-only diff on closed ideas with rc 71 unless overridden', () => {
    const m = mk(0, ['ideas/done/foo.md']);
    expect(mqAdd(args(['b', 's']), m.d)).toBe(EXIT_NOTE_ONLY);
    expect(m.calls).toEqual([]);
    expect(m.out[0]).toContain('ideas/done/foo.md');
    expect(mqAdd(args(['b', 's', '--allow-note-only']), mk(0, ['ideas/done/foo.md']).d)).toBe(0);
    expect(mqAdd(args(['b', 's']), mk(0, ['ideas/done/foo.md', 'tools/ci/a.md']).d)).toBe(0);
  });
});

describe('mq-add head guard', () => {
  it('refuses when the main checkout is not on main with a code distinct from rc 7', () => {
    const m = mk(0);
    expect(mqAdd(args(['b', 's']), { ...m.d, head: () => 'worktree-x' })).toBe(EXIT_HEAD_NOT_MAIN);
    expect(EXIT_HEAD_NOT_MAIN).not.toBe(7);
    expect(m.calls).toEqual([]);
    expect(m.out[0]).toContain('not main');
    expect(mqAdd(args(['b', 's']), { ...m.d, head: () => '' })).toBe(EXIT_HEAD_NOT_MAIN);
  });
  it('queues when HEAD is main', () => {
    expect(mqAdd(args(['b', 's']), { ...mk(0).d, head: () => 'main' })).toBe(0);
  });
});

describe('mq-add --wait', () => {
  const lg = (r: { rc: number; line: string } | undefined): { d: MqDeps; out: string[]; calls: string[][] } => {
    const m = mk(0);
    return { ...m, d: { ...m.d, enqueueAndWait: () => r } };
  };
  it('parses --wait and --wait-min, default off', () => {
    expect(args(['b', 's'])).toMatchObject({ wait: false, waitMin: 15 });
    expect(args(['b', 's', '--wait', '--wait-min', '3'])).toMatchObject({ wait: true, waitMin: 3 });
  });
  it('success path prints the runner line, exits with its rc and releases the claim', () => {
    const { d, out, calls } = lg({ rc: 0, line: 'mq: b rc=0' });
    expect(mqAdd(args(['b', 's', '--wait']), d)).toBe(0);
    expect(out).toContain('mq: b rc=0');
    expect(calls.some((c) => c[0] === 'merge:queue')).toBe(false);
    expect(calls).toContainEqual(['pool:check', '--release', 'b']);
  });
  it('failure rc is passed through without release', () => {
    const { d, calls } = lg({ rc: 4, line: 'mq: b rc=4' });
    expect(mqAdd(args(['b', 's', '--wait']), d)).toBe(4);
    expect(calls).toEqual([]);
  });
  it('timeout path exits 124', () => {
    const { d, out } = lg(undefined);
    expect(mqAdd(args(['b', 's', '--wait', '--wait-min', '1']), d)).toBe(124);
    expect(out.at(-1)).toContain('timeout');
  });
  it('without --wait the injected waiter is not used', () => {
    const { d, calls } = lg({ rc: 9, line: 'x' });
    expect(mqAdd(args(['b', 's']), d)).toBe(0);
    expect(calls[0]).toEqual(['merge:queue', 'b', 's']);
  });
});

describe('waitForResult', () => {
  const run = (script: string[], timeoutMs: number): ReturnType<typeof waitForResult> => {
    let t = 0;
    let i = 0;
    return waitForResult('b', timeoutMs, { readLog: () => script[Math.min(i, script.length - 1)] as string, now: () => t, sleep: (ms) => { t += ms; i++; } }, 1000);
  };
  it('ignores earlier lines, finds the branch result', () => {
    expect(run(['mq: b rc=1\n', 'mq: b rc=1\nmq: other rc=0\n', 'mq: b rc=1\nmq: other rc=0\nmq: b rc=0\n'], 60000)).toEqual({ rc: 0, line: 'mq: b rc=0' });
  });
  it('maps a skip line to rc 3', () => {
    expect(findResult('x\nmq: skip b (0 ahead or missing)\n', 'b')?.rc).toBe(3);
  });
  it('times out', () => {
    expect(run(['', ''], 3000)).toBeUndefined();
  });
});

describe('mq-add scope', () => {
  it('prints diff stat and queue length after queued', () => {
    const m = mk(0, ['a.md']);
    expect(mqAdd(args(['b', 's']), { ...m.d, stat: () => ' a.md | 2 +-\n', queueLength: () => 3 })).toBe(0);
    expect(m.out.slice(0, 3)).toEqual(['queued b', ' a.md | 2 +-', 'queue length 3']);
  });
  it('refuses when every changed file is identical on main', () => {
    const m = mk(0, ['a.md']);
    expect(mqAdd(args(['b', 's']), { ...m.d, identicalOnMain: () => true })).toBe(EXIT_IDENTICAL);
    expect(m.calls).toEqual([]);
    expect(m.out[0]).toContain('identical on main');
    expect(mqAdd(args(['b', 's']), { ...mk(0, ['a.md']).d, identicalOnMain: () => false })).toBe(0);
  });
});

describe('mq-add --wait-min bounds', () => {
  const w = (v: string[]): number | undefined => parseMqArgs(['b', 's', '--wait', '--wait-min', ...v])?.waitMin;
  it('accepts plain decimal 1..MAX_WAIT_MIN', () => {
    expect(w(['1'])).toBe(1);
    expect(w(['240'])).toBe(240);
  });
  it.each([['-5'], ['Infinity'], ['0x10'], ['0'], ['241'], ['1.5'], ['1e2'], [' 5'], ['']])('rejects %j', (v) => {
    expect(parseMqArgs(['b', 's', '--wait', '--wait-min', v])).toBeUndefined();
  });
  it('rejects a missing value', () => {
    expect(parseMqArgs(['b', 's', '--wait', '--wait-min'])).toBeUndefined();
  });
});
