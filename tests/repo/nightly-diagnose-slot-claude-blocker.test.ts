import { describe, expect, it } from 'vitest';
import { claudeBlocker } from '../../tools/ci/nightly-diagnose-slot';
import { isSubmitFailed } from '../../tools/ci/nightly-resubmit';
import type { NightlyStatus } from '../../tools/ci/nightly-status';

const st = (state: string, reason: string): NightlyStatus => ({ state, reason }) as unknown as NightlyStatus;

describe('claudeBlocker', () => {
  it('matches both prefixes', () => {
    expect(claudeBlocker(['claude blocked by managed settings: x'])).toBe('claude blocked by managed settings: x');
    expect(claudeBlocker(['claude not authenticated (login)'])).toBe('claude not authenticated (login)');
  });
  it('returns the first match', () => {
    expect(claudeBlocker(['other', 'claude not authenticated a', 'claude blocked by managed settings b'])).toBe('claude not authenticated a');
  });
  it('is undefined for an empty list or non-prefix text', () => {
    expect(claudeBlocker([])).toBeUndefined();
    expect(claudeBlocker(['the claude not authenticated', 'Claude not authenticated'])).toBeUndefined();
  });
});

describe('isSubmitFailed', () => {
  it('is true for not-run with a submit-failure reason', () => {
    expect(isSubmitFailed(st('not-run', 'submit failed (exit 3): ssh'))).toBe(true);
    expect(isSubmitFailed(st('not-run', 'no job id from the router'))).toBe(true);
  });
  it('is false for other reasons, other states or undefined', () => {
    expect(isSubmitFailed(st('not-run', 'PC job lost'))).toBe(false);
    expect(isSubmitFailed(st('not-run', 'was: submit failed'))).toBe(false);
    expect(isSubmitFailed(st('red', 'submit failed'))).toBe(false);
    expect(isSubmitFailed(undefined)).toBe(false);
  });
});
