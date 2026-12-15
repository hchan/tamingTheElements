import { describe, expect, it } from 'vitest';
import { parsePcJobProgress, pcJobStallText } from '../../tools/ci/coord-tick-pcjob';

const LOG = [
  'Running 10 tests using 1 worker',
  '  ✓  1 [chromium] › a.spec.ts:3:1 › one (30s)',
  '  ✓  2 [chromium] › a.spec.ts:9:1 › two (30s)',
].join('\n');

describe('parsePcJobProgress', () => {
  it('returns undefined for null, undefined, empty and garbage logs', () => {
    expect(parsePcJobProgress(null)).toBeUndefined();
    expect(parsePcJobProgress(undefined)).toBeUndefined();
    expect(parsePcJobProgress('')).toBeUndefined();
    expect(parsePcJobProgress('Running 10 tests\nnot a result line')).toBeUndefined();
  });

  it('counts done tests, total, rate and eta', () => {
    expect(parsePcJobProgress(LOG)).toEqual({ done: 2, total: 10, perMin: 2, etaMin: 4 });
  });

  it('leaves total and eta null without a Running line', () => {
    const p = parsePcJobProgress('  ✓  1 [chromium] › a.spec.ts:3:1 › one (1m)');
    expect(p).toEqual({ done: 1, total: null, perMin: 1, etaMin: null });
  });
});

describe('pcJobStallText', () => {
  const start = 1_000_000_000_000;
  const running = `${LOG}\n  3 [chromium] › b.spec.ts:1:1 › three`;

  it('is undefined without a start time or log', () => {
    expect(pcJobStallText(running, null, start)).toBeUndefined();
    expect(pcJobStallText(running, undefined, start)).toBeUndefined();
    expect(pcJobStallText(null, start, start + 1000)).toBeUndefined();
  });

  it('is undefined when idle is small and no test is running', () => {
    expect(pcJobStallText(LOG, start, start + 400_000)).toBeUndefined();
  });

  it('names the running spec without STALLED under the window', () => {
    // idle = 460 - 60 finished - 300 setup = 100 s
    expect(pcJobStallText(running, start, start + 460_000)).toBe('now b.spec.ts:1:1 › three 2m');
  });

  it('adds STALLED past the window', () => {
    // idle = 3000 - 60 - 300 = 2640 s = 44m, over 900 s
    expect(pcJobStallText(running, start, start + 3_000_000)).toBe('STALLED idle 44m, now b.spec.ts:1:1 › three 44m');
  });
});
