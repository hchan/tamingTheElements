import { describe, expect, it } from 'vitest';
import { FINAL, POLL_MS_DEFAULT, POLL_MS_FLOOR, UNREACHABLE_GRACE_MS, effectiveLane, finalExit, graceMsOf, pollMsOf, submitPlan } from '../../tools/gpu-queue/client-pure';
import * as client from '../../tools/gpu-queue/client';

describe('gpu-queue client-pure helpers', () => {
  it('pollMsOf accepts digits at or above the floor, else the default', () => {
    expect(pollMsOf({})).toBe(POLL_MS_DEFAULT);
    expect(pollMsOf({ TTE_JOBS_POLL_MS: '500' })).toBe(500);
    expect(pollMsOf({ TTE_JOBS_POLL_MS: String(POLL_MS_FLOOR - 1) })).toBe(POLL_MS_DEFAULT);
    expect(pollMsOf({ TTE_JOBS_POLL_MS: 'abc' })).toBe(POLL_MS_DEFAULT);
  });

  it('graceMsOf reads digits only', () => {
    expect(graceMsOf({})).toBe(UNREACHABLE_GRACE_MS);
    expect(graceMsOf({ TTE_JOBS_UNREACHABLE_MS: '5000' })).toBe(5000);
    expect(graceMsOf({ TTE_JOBS_UNREACHABLE_MS: '-1' })).toBe(UNREACHABLE_GRACE_MS);
  });

  it('finalExit maps states to exit codes and FINAL lists the final states', () => {
    expect(finalExit('failed', undefined)).toBe(93);
    expect(finalExit('done', undefined)).toBe(0);
    expect(finalExit('failed', 2)).toBe(2);
    expect(finalExit('cancelled', 0)).toBe(130);
    expect([...FINAL].sort()).toEqual(['cancelled', 'done', 'failed', 'lost']);
  });

  it('effectiveLane downgrades cpu-unit without the cap', () => {
    expect(effectiveLane('cpu-unit', [])).toBe('cpu-short');
    expect(effectiveLane('cpu-unit', ['raw-lane-unit'])).toBe('cpu-unit');
    expect(effectiveLane('cpu-full', undefined)).toBe('cpu-full');
  });

  it('submitPlan picks lane and flags from the caps', () => {
    expect(submitPlan('cpu-short', 'normal', [])).toEqual({ lane: 'cpu-short', flags: [] });
    expect(submitPlan('cpu-short', 'high', ['raw-priority'])).toEqual({ lane: 'cpu-short', flags: ['--priority', 'high'] });
    expect(submitPlan('cpu-short', 'top', ['raw-priority-top'])).toEqual({ lane: 'cpu-short', flags: ['--priority', 'top'] });
    expect(submitPlan('cpu-short', 'top', ['raw-priority'])).toEqual({ lane: 'cpu-short', flags: ['--priority', 'high'] });
    expect(submitPlan('cpu-short', 'top', [])).toEqual({ lane: 'cpu-full', flags: [] });
  });

  it('client.ts still re-exports the moved names', () => {
    expect(client.submitPlan).toBe(submitPlan);
    expect(client.finalExit).toBe(finalExit);
    expect(client.pollMsOf).toBe(pollMsOf);
  });
});
