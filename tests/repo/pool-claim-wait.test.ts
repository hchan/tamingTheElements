import { describe, expect, it } from 'vitest';
import { EXIT_PACING, parseArgs } from '../../tools/ci/pool-check';
import { claimWithWait, HEARTBEAT_MS, retryDelayMs, WAIT_CAP_MS } from '../../tools/ci/pool-claim-wait';

describe('pool-claim-wait', () => {
  it('waits by default; --no-wait opts out; --wait still accepted', () => {
    expect(parseArgs(['x', '--claim', '--wait'])?.wait).toBe(true);
    expect(parseArgs(['x', '--claim'])?.wait).toBe(true);
    expect(parseArgs(['x', '--claim', '--no-wait'])?.wait).toBe(false);
    expect(parseArgs(['x', '--no-wait', '--claim'])?.wait).toBe(false);
  });
  it('--files/--shared take a comma list or space-separated values', () => {
    expect(parseArgs(['x', '--files', 'a,b'])?.brief.files).toEqual(['a', 'b']);
    const p = parseArgs(['x', '--files', 'a', 'b', '--sim', 'no', '--shared', 'c', 'd', '--claim']);
    expect(p?.brief.files).toEqual(['a', 'b']);
    expect(p?.brief.shared).toEqual(['c', 'd']);
    expect(p?.simNo).toBe(true);
    expect(p?.claim).toBe(true);
    expect(parseArgs(['x', '--bogus'])).toBeUndefined();
  });
  it('parses the retry minutes', () => {
    expect(retryDelayMs('launch pacing: another claim is only 1 min old, retry in 4 min')).toBe(240_000);
    expect(retryDelayMs('retry in 0 min')).toBe(60_000);
    expect(retryDelayMs('shared file X held by Y')).toBeUndefined();
  });
  it('waits for the printed time (1 min) on a fake clock, then claims', () => {
    let clock = 0; const slept: number[] = [];
    const attempt = () => (clock < 60_000 ? { code: EXIT_PACING, busy: 'launch pacing: x, retry in 1 min' } : { code: 0 });
    const r = claimWithWait(attempt, (ms) => { slept.push(ms); clock += ms; }, EXIT_PACING);
    expect(r.code).toBe(0);
    expect(slept).toEqual([60_000]);
    expect(r.waitedMs).toBe(60_000);
  });
  it('waits 4 min of pacing (several retries) on a fake clock, then claims with exit 0', () => {
    let clock = 0; let claimed = 0; const slept: number[] = [];
    const attempt = () => {
      if (clock < 240_000) return { code: EXIT_PACING, busy: `launch pacing: x, retry in ${String(Math.ceil((240_000 - clock) / 60_000))} min` };
      claimed++; return { code: 0 };
    };
    const r = claimWithWait(attempt, (ms) => { slept.push(ms); clock += ms; }, EXIT_PACING);
    expect(r.code).toBe(0);
    expect(claimed).toBe(1);
    expect(r.waitedMs).toBe(240_000);
  });
  it('caps the wait at 10 min by default and returns exit 19 when pacing never clears', () => {
    const slept: number[] = [];
    const r = claimWithWait(() => ({ code: EXIT_PACING, busy: 'launch pacing: x, retry in 4 min' }), (ms) => slept.push(ms), EXIT_PACING);
    expect(r.code).toBe(EXIT_PACING);
    expect(r.waitedMs).toBe(600_000);
    expect(slept.reduce((a, b) => a + b, 0)).toBe(600_000);
    expect(WAIT_CAP_MS).toBe(600_000);
    expect(HEARTBEAT_MS).toBe(30_000);
  });
  it('does not wait on other refusals', () => {
    const slept: number[] = [];
    expect(claimWithWait(() => ({ code: 11, busy: 'retry in 2 min' }), (ms) => slept.push(ms), EXIT_PACING).code).toBe(11);
    expect(slept).toEqual([]);
  });
});
