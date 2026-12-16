// Cases added after a mutation probe (mutation-probe-tools-misc-1216) showed the sibling tests of these tools helpers stayed green under a flipped condition or constant.
import { describe, expect, it } from 'vitest';
import { pairResidual, wilson } from '../../tools/sim/pair-stats';
import { KNOWN_STATES, POLL_MS_CEIL, POLL_MS_DEFAULT, POLL_MS_FLOOR, UNKNOWN_STATE_POLLS, graceMsOf, nextOffset, pollMsOf, submitPlan } from '../../tools/gpu-queue/client-pure';
// @ts-expect-error .mts helper outside src
import { parseIntArg } from '../../tools/sim/cli-int.mts';
import { parseBatches } from '../../tools/live-match-args';

const fail = (m: string): never => { throw new Error(m); };

describe('pair-stats edges', () => {
  it('wilson upper bound never exceeds 1 for a clean sweep', () => {
    expect(wilson(5, 5).hi).toBe(1);
    expect(wilson(0, 5).lo).toBe(0);
  });
  it('pairResidual with no games is a neutral 0.5 rate', () => {
    expect(pairResidual(0, 0, 0.5, 0.5).p).toBe(0.5);
  });
});

describe('gpu-queue client-pure edges', () => {
  it('pollMsOf accepts exactly the floor and the ceiling', () => {
    expect(pollMsOf({ TTE_JOBS_POLL_MS: String(POLL_MS_FLOOR) })).toBe(POLL_MS_FLOOR);
    expect(pollMsOf({ TTE_JOBS_POLL_MS: String(POLL_MS_CEIL) })).toBe(POLL_MS_CEIL);
    expect(pollMsOf({ TTE_JOBS_POLL_MS: String(POLL_MS_CEIL + 1) })).toBe(POLL_MS_DEFAULT);
  });
  it('graceMsOf ignores a non-digit value', () => {
    expect(graceMsOf({ TTE_JOBS_UNREACHABLE_MS: 'abc' })).toBe(120_000);
    expect(graceMsOf({ TTE_JOBS_UNREACHABLE_MS: '1.5' })).toBe(120_000);
  });
  it('nextOffset rejects a fractional forward value', () => {
    expect(nextOffset(7.5, 5)).toBe(5);
    expect(nextOffset(8, 5)).toBe(8);
  });
  it('cancelling is a known state and the unknown give-up count is 3', () => {
    expect(KNOWN_STATES.has('cancelling')).toBe(true);
    expect(UNKNOWN_STATE_POLLS).toBe(3);
  });
  it('a cpu-unit job on a server without raw-lane-unit goes to cpu-short, also for high and top priority', () => {
    expect(submitPlan('cpu-unit', 'top', ['raw-priority']).lane).toBe('cpu-short');
    expect(submitPlan('cpu-unit', 'high', ['raw-priority']).lane).toBe('cpu-short');
  });
});

describe('sim cli-int edges', () => {
  it('accepts a 15-digit value and the exact max, rejects a missing value without fallback', () => {
    expect(parseIntArg('999999999999999', 'n', { min: 0, fail })).toBe(999999999999999);
    expect(parseIntArg('5', 'n', { min: 0, max: 5, fail })).toBe(5);
    expect(() => parseIntArg(undefined, 'n', { min: 0, fail })).toThrow(/expected an integer/);
  });
});

describe('live-match parseBatches edges', () => {
  it('defaults to 20, rejects zero and unsafe integers', () => {
    expect(parseBatches(undefined)).toBe(20);
    expect(parseBatches('0')).toBeUndefined();
    expect(parseBatches('99999999999999999999')).toBeUndefined();
    expect(parseBatches('1')).toBe(1);
  });
});
