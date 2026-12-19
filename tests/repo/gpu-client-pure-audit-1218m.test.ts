import { describe, expect, it } from 'vitest';
import { effectiveLane, finalExit, nextOffset, pollMsOf, graceMsOf, submitPlan, unknownStreak, isUnknownStateError, unknownStateMessage } from '../../tools/gpu-queue/client-pure';

describe('gpu client-pure audit 1218m', () => {
  it('pollMsOf and graceMsOf boundaries', () => {
    expect(pollMsOf({ TTE_JOBS_POLL_MS: '100' })).toBe(100);
    expect(pollMsOf({ TTE_JOBS_POLL_MS: '99' })).toBe(2000);
    expect(pollMsOf({ TTE_JOBS_POLL_MS: '2147483647' })).toBe(2147483647);
    expect(pollMsOf({ TTE_JOBS_POLL_MS: '2147483648' })).toBe(2000);
    expect(pollMsOf({ TTE_JOBS_POLL_MS: '12x' })).toBe(2000);
    expect(graceMsOf({})).toBe(120000);
    expect(graceMsOf({ TTE_JOBS_UNREACHABLE_MS: '0' })).toBe(0);
    expect(graceMsOf({ TTE_JOBS_UNREACHABLE_MS: '-5' })).toBe(120000);
  });
  it('finalExit mapping', () => {
    expect(finalExit('lost', 0)).toBe(93);
    expect(finalExit('cancelled', 0)).toBe(130);
    expect(finalExit('failed', 7)).toBe(7);
    expect(finalExit('failed', undefined)).toBe(93);
    expect(finalExit('done', undefined)).toBe(0);
  });
  it('nextOffset and unknownStreak', () => {
    expect(nextOffset(5, 5)).toBe(5);
    expect(nextOffset(4, 5)).toBe(5);
    expect(nextOffset(5.5, 5)).toBe(5);
    expect(nextOffset(9, 5)).toBe(9);
    expect(unknownStreak('running', 2)).toBe(0);
    expect(unknownStreak('weird', 2)).toBe(3);
    expect(isUnknownStateError(unknownStateMessage('j1', 'x'))).toBe(true);
    expect(isUnknownStateError('server reports unrecognised state only')).toBe(false);
    expect(unknownStateMessage('j1', 'x')).toBe('job j1: server reports unrecognised state "x" 3 polls in a row; treating it as lost');
  });
  it('lane and priority plan', () => {
    expect(effectiveLane('cpu-unit', ['raw-lane-unit'])).toBe('cpu-unit');
    expect(effectiveLane('cpu-unit', [])).toBe('cpu-short');
    expect(effectiveLane('cpu-full', [])).toBe('cpu-full');
    expect(submitPlan('cpu-short', 'top', ['raw-priority-top'])).toEqual({ lane: 'cpu-short', flags: ['--priority', 'top'] });
    expect(submitPlan('cpu-short', 'top', ['raw-priority'])).toEqual({ lane: 'cpu-short', flags: ['--priority', 'high'] });
    expect(submitPlan('cpu-short', 'top', [])).toEqual({ lane: 'cpu-full', flags: [] });
    expect(submitPlan('cpu-short', 'high', ['raw-priority'])).toEqual({ lane: 'cpu-short', flags: ['--priority', 'high'] });
    expect(submitPlan('cpu-short', 'high', [])).toEqual({ lane: 'cpu-short', flags: [] });
    expect(submitPlan('cpu-short', 'normal', ['raw-priority'])).toEqual({ lane: 'cpu-short', flags: [] });
  });
});
