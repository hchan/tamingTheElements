import { describe, expect, it, vi } from 'vitest';
import { RC124_MAX_QUEUE, REQUEUED_LINE, queueLength, runWithRc124Requeue, shouldRequeue } from '../../tools/ci/rc124-requeue';
import { runOnPc, type PcDeps } from '../../tools/ci/gate-pc';

const seq = (codes: (number | undefined)[]) => vi.fn(() => Promise.resolve(codes.shift()));

describe('rc 124 requeue', () => {
  it('queueLength sums lanes, undefined when unknown', () => {
    expect(queueLength({ short: 1, full: 2, unit: 0 })).toBe(3);
    expect(queueLength(undefined)).toBeUndefined();
  });
  it('shouldRequeue needs rc 124, a known queue below the cap and no earlier requeue', () => {
    expect(shouldRequeue(124, RC124_MAX_QUEUE - 1, false)).toBe(true);
    expect(shouldRequeue(124, RC124_MAX_QUEUE, false)).toBe(false);
    expect(shouldRequeue(124, undefined, false)).toBe(false);
    expect(shouldRequeue(124, 0, true)).toBe(false);
    expect(shouldRequeue(1, 0, false)).toBe(false);
  });
  it('124 with a short queue reruns once and prints timeout, requeued', async () => {
    const run = seq([124, 0]);
    const out = vi.fn();
    expect(await runWithRc124Requeue(run, () => 0, out)).toBe(0);
    expect(run).toHaveBeenCalledTimes(2);
    expect(out).toHaveBeenCalledWith(expect.stringContaining(REQUEUED_LINE));
  });
  it('124 with a long queue is not rerun', async () => {
    const run = seq([124, 0]);
    expect(await runWithRc124Requeue(run, () => RC124_MAX_QUEUE, vi.fn())).toBe(124);
    expect(run).toHaveBeenCalledTimes(1);
  });
  it('two 124s stop after one requeue', async () => {
    const run = seq([124, 124, 0]);
    expect(await runWithRc124Requeue(run, () => 0, vi.fn())).toBe(124);
    expect(run).toHaveBeenCalledTimes(2);
  });
  it.each([0, 1, 94, 95, undefined])('rc %s is final with no rerun', async (c) => {
    const run = seq([c, 0]);
    expect(await runWithRc124Requeue(run, () => 0, vi.fn())).toBe(c);
    expect(run).toHaveBeenCalledTimes(1);
  });
  it('runOnPc passes a job rc 124 through instead of folding it into 1', async () => {
    const d = {
      queue: { ready: () => Promise.resolve(true), submit: () => Promise.resolve('raw'), poll: () => Promise.resolve(124), fetch: () => Promise.reject(new Error('x')), cancel: () => Promise.resolve() },
      prepare: () => undefined, sha: 'abcdef0123', dir: '.scratch/rc124-test', newId: () => 'rc124', out: () => undefined,
    } as unknown as PcDeps;
    expect(await runOnPc(d)).toBe(124);
  });
});
