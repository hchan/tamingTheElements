import { describe, expect, it, vi } from 'vitest';
import { runPcRetryOnBusy } from '../../tools/ci/check-builder';

const stub = (codes: (number | undefined)[]) => {
  const run = vi.fn(() => Promise.resolve(codes.shift()));
  const pause = vi.fn();
  return { run, pause };
};

describe('check:builder --pc-only busy retry', () => {
  it('95 then 0 exits 0 after one bounded pause', async () => {
    const { run, pause } = stub([95, 0]);
    expect(await runPcRetryOnBusy(run, pause)).toBe(0);
    expect(run).toHaveBeenCalledTimes(2);
    expect(pause).toHaveBeenCalledTimes(1);
  });
  it('two 95s exit 95 and never retry a third time', async () => {
    const { run, pause } = stub([95, 95, 0]);
    expect(await runPcRetryOnBusy(run, pause)).toBe(95);
    expect(run).toHaveBeenCalledTimes(2);
  });
  it.each([0, 1, 94])('code %i is final with no retry', async (c) => {
    const { run, pause } = stub([c]);
    expect(await runPcRetryOnBusy(run, pause)).toBe(c);
    expect(run).toHaveBeenCalledTimes(1);
    expect(pause).not.toHaveBeenCalled();
  });
});
