import { EventEmitter } from 'node:events';
import { describe, expect, it, vi } from 'vitest';
import { pcRunAfterMerge, triggerPcRun } from '../../tools/ci/merge-queue-pure';

describe('pcRunAfterMerge', () => {
  it('submits for a red-fix subject', () => {
    expect(pcRunAfterMerge({ subject: 'Merge redmain-fix for spec X (foo)', branch: 'foo', frozen: false }).submit).toBe(true);
    expect(pcRunAfterMerge({ subject: 'Merge Fix red unit test (foo)', branch: 'foo', frozen: false }).submit).toBe(true);
  });
  it('submits for a red-fix branch name', () => {
    expect(pcRunAfterMerge({ subject: 'Merge x (y)', branch: 'redmain-fix-abc', frozen: false }).submit).toBe(true);
  });
  it('does not submit for an ordinary merge', () => {
    expect(pcRunAfterMerge({ subject: 'Merge new feature (feat)', branch: 'feat', frozen: false }).submit).toBe(false);
  });
  it('does not submit under a freeze', () => {
    expect(pcRunAfterMerge({ subject: 'Merge redmain-fix (a)', branch: 'a', frozen: true })).toEqual({ submit: false, reason: 'PC gate freeze' });
  });
});

describe('triggerPcRun', () => {
  it('spawns detached pc-gate submit without waiting', () => {
    const unref = vi.fn();
    const fake = vi.fn(() => Object.assign(new EventEmitter(), { unref }));
    expect(triggerPcRun('/x', fake as never)).toBe('submitted');
    expect(fake).toHaveBeenCalledWith('corepack', expect.arrayContaining(['tools/ci/pc-gate.ts', 'submit']), expect.objectContaining({ detached: true, stdio: 'ignore' }));
    expect(unref).toHaveBeenCalled();
  });
  it('never throws', () => {
    expect(triggerPcRun('/x', (() => { throw new Error('boom'); }))).toBe('failed (boom)');
  });
});
