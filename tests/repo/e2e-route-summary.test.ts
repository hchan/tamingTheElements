import { describe, expect, it } from 'vitest';
import { FETCH_SKIP_BELOW, FETCH_TRIM_BELOW, dur, fetchPlan, resultLines, serverTrouble, summarize } from '../../tools/ci/e2e-route-summary';
import * as remote from '../../tools/ci/e2e-route-remote';

describe('fetchPlan thresholds', () => {
  it('fetches everything when free space is unknown or at/above the trim floor', () => {
    expect(fetchPlan(undefined)).toEqual({ skip: false, capMb: undefined });
    expect(fetchPlan(FETCH_TRIM_BELOW)).toEqual({ skip: false, capMb: undefined });
  });
  it('trims traces between the skip and trim floors', () => {
    expect(fetchPlan(FETCH_TRIM_BELOW - 1)).toEqual({ skip: false, capMb: 0 });
    expect(fetchPlan(FETCH_SKIP_BELOW)).toEqual({ skip: false, capMb: 0 });
  });
  it('skips the fetch under the skip floor', () => {
    expect(fetchPlan(FETCH_SKIP_BELOW - 1)).toEqual({ skip: true });
    expect(fetchPlan(0)).toEqual({ skip: true });
  });
});

describe('dur', () => {
  it('prints whole seconds under a minute, rounding to the nearest second', () => {
    expect(dur(0)).toBe('0s');
    expect(dur(59_400)).toBe('59s');
  });
  it('switches to minutes with zero-padded seconds from 60 s', () => {
    expect(dur(59_600)).toBe('1m00s');
    expect(dur(125_000)).toBe('2m05s');
    expect(dur(3_600_000)).toBe('60m00s');
  });
});

describe('serverTrouble', () => {
  const ts = (t: string, m: string): string => `2026-12-01T${t}.000Z ${m}`;
  it('keeps only trouble lines at or after the since stamp', () => {
    const log = [ts('10:00:00', 'EXITED early'), ts('11:00:00', 'ok'), ts('12:00:00', 'port in use'), 'no stamp gave up'].join('\n');
    expect(serverTrouble(log, '2026-12-01T11:00:00.000Z')).toEqual([ts('12:00:00', 'port in use')]);
    expect(serverTrouble(log, '')).toHaveLength(2);
  });
  it('caps at 10 lines', () => {
    const log = Array.from({ length: 15 }, () => ts('10:00:00', 'unresponsive')).join('\n');
    expect(serverTrouble(log, '')).toHaveLength(10);
  });
});

describe('summary helpers', () => {
  it('summarize and resultLines format a report', () => {
    const sum = summarize({ stats: { expected: 2, unexpected: 1, flaky: 1, skipped: 0, duration: 65000 }, suites: [{ specs: [{ ok: false, file: 'a.ts', line: 3, title: 't', tests: [{ results: [{ error: { message: 'boom\nmore' } }] }] }] }] });
    expect(resultLines('id', 'abcdef123', 'short', 1, sum, 4)).toEqual([
      'PC e2e id abcdef1 short x1: 2 passed, 1 failed, 0 skipped, 1 flaky, 1m05s (queue 4s)\n',
      '  a.ts:3 t: boom\n',
    ]);
  });
  it('remote re-exports the helpers', () => {
    expect(remote.fetchPlan).toBe(fetchPlan);
    expect(remote.summarize).toBe(summarize);
  });
});
