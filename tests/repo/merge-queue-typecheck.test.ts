import { describe, expect, it } from 'vitest';
import { firstErrorLines, postMergeMode, postMergeSteps, redVerdict, runSteps } from '../../tools/ci/merge-queue-pure';
import { EXIT_NEW_RED, rcEntry } from '../../tools/ci/mq-rc';

const plan = postMergeMode({ flagOn: true, frozen: false, fix: false, changed: ['tests/repo/a.test.ts'], noLaptopGates: true });

describe('merge:queue typecheck under no-laptop-gates', () => {
  it('runs pnpm typecheck alone when nothing lintable changed in skip mode', () => {
    expect(plan.mode).toBe('skip');
    expect(postMergeSteps(plan.mode, ['x.md'], () => true)).toEqual([['pnpm', 'typecheck']]);
  });
  it('a failing typecheck stops the run, is a new red when the parent passes, and maps to the revert rc', () => {
    const err = Array.from({ length: 14 }, (_, i) => `tests/repo/a.test.ts(${String(i + 1)},1): error TS2322: bad ${String(i)}`).join('\n');
    const r = runSteps(postMergeSteps(plan.mode, [], () => true), () => ({ status: 2, stdout: err, stderr: '' }));
    expect(r.status).toBe(2);
    expect(r.failedCmd).toEqual(['pnpm', 'typecheck']);
    expect(redVerdict(['pnpm typecheck'], { 'pnpm typecheck': true }).action).toBe('revert');
    expect(firstErrorLines(r.out)).toHaveLength(10);
    expect(rcEntry(EXIT_NEW_RED)?.meaning).toContain('reverted');
  });
  it('a passing typecheck lands the merge', () => {
    expect(runSteps(postMergeSteps(plan.mode, [], () => true), () => ({ status: 0, stdout: '', stderr: '' })).status).toBe(0);
  });
});
