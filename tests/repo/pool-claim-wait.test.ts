import { describe, expect, it } from 'vitest';
import { EXIT_PACING, parseArgs } from '../../tools/ci/pool-check';
import { claimWithWait, retryDelayMs, WAIT_CAP_MS } from '../../tools/ci/pool-claim-wait';

describe('pool-claim-wait', () => {
  it('parses --wait', () => {
    expect(parseArgs(['x', '--claim', '--wait'])?.wait).toBe(true);
    expect(parseArgs(['x', '--claim'])?.wait).toBe(false);
  });
  it('parses the retry minutes', () => {
    expect(retryDelayMs('launch pacing: another claim is only 1 min old, retry in 4 min')).toBe(240_000);
    expect(retryDelayMs('retry in 0 min')).toBe(60_000);
    expect(retryDelayMs('shared file X held by Y')).toBeUndefined();
  });
  it('waits for the printed time on a fake clock, then claims', () => {
    let clock = 0; const slept: number[] = [];
    const attempt = () => (clock < 180_000 ? { code: EXIT_PACING, busy: 'launch pacing: x, retry in 3 min' } : { code: 0 });
    const r = claimWithWait(attempt, (ms) => { slept.push(ms); clock += ms; }, EXIT_PACING);
    expect(r.code).toBe(0);
    expect(slept).toEqual([180_000]);
    expect(r.waitedMs).toBe(180_000);
  });
  it('gives up with exit 19 when the wait would pass the 6 min cap', () => {
    const slept: number[] = [];
    const r = claimWithWait(() => ({ code: EXIT_PACING, busy: 'launch pacing: x, retry in 9 min' }), (ms) => slept.push(ms), EXIT_PACING);
    expect(r.code).toBe(EXIT_PACING);
    expect(slept).toEqual([]);
    const r2 = claimWithWait(() => ({ code: EXIT_PACING, busy: 'launch pacing: x, retry in 4 min' }), (ms) => slept.push(ms), EXIT_PACING);
    expect(r2.code).toBe(EXIT_PACING);
    expect(slept).toEqual([240_000]);
    expect(WAIT_CAP_MS).toBe(360_000);
  });
  it('does not wait on other refusals', () => {
    const slept: number[] = [];
    expect(claimWithWait(() => ({ code: 11, busy: 'retry in 2 min' }), (ms) => slept.push(ms), EXIT_PACING).code).toBe(11);
    expect(slept).toEqual([]);
  });
});
