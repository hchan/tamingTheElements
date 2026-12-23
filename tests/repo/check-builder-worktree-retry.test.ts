import { describe, expect, it, vi } from 'vitest';
import { gitErrorLine, isWorktreeFailure, runPcRetryOnWorktreeFail } from '../../tools/ci/check-builder';

const WT = 'fatal: could not create work tree\ngate not run on the PC (git worktree failed); no Mac fallback\n';

describe('check:builder retry on PC git worktree failure', () => {
  it('fail then ok: one retry, exit 0', async () => {
    const run = vi.fn().mockResolvedValueOnce({ rc: 94, text: WT }).mockResolvedValueOnce({ rc: 0, text: '' });
    const pause = vi.fn();
    const log = vi.fn();
    expect(await runPcRetryOnWorktreeFail(run, pause, log)).toBe(0);
    expect(run).toHaveBeenCalledTimes(2);
    expect(pause).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0]?.[0]).toContain('fatal: could not create work tree');
  });
  it('fail twice: exit 94', async () => {
    const run = vi.fn().mockResolvedValue({ rc: 94, text: WT });
    const pause = vi.fn();
    expect(await runPcRetryOnWorktreeFail(run, pause, vi.fn())).toBe(94);
    expect(run).toHaveBeenCalledTimes(2);
    expect(pause).toHaveBeenCalledTimes(1);
  });
  it('another reason: no retry', async () => {
    const run = vi.fn().mockResolvedValue({ rc: 94, text: 'gate not run on the PC (job over 60 min, cancelled)\n' });
    const pause = vi.fn();
    expect(await runPcRetryOnWorktreeFail(run, pause, vi.fn())).toBe(94);
    expect(run).toHaveBeenCalledTimes(1);
    expect(pause).not.toHaveBeenCalled();
  });
  it('helpers', () => {
    expect(isWorktreeFailure(WT)).toBe(true);
    expect(isWorktreeFailure('nothing')).toBe(false);
    expect(gitErrorLine(WT)).toBe('fatal: could not create work tree');
  });
});
