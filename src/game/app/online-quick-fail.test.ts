import { describe, expect, it } from 'vitest';
import { ERR_BUSY, ERR_NO_ROOM, ERR_SIM_MISMATCH } from '../net/ws/relay-errors';
import type { OnlineFailure } from '../net/ws/online-client';
import { failurePlan, rejectState, restSeconds, restText } from './online-quick-fail';
import { rejectText, UPDATE_TEXT } from './online-quick-model';

const f = (x: OnlineFailure): OnlineFailure => x;

describe('failurePlan', () => {
  it('closes the connection for network, bad-response, not-configured and update failures', () => {
    expect(failurePlan(f({ kind: 'network' })).closeClient).toBe(true);
    expect(failurePlan(f({ kind: 'closed' })).closeClient).toBe(true);
    expect(failurePlan(f({ kind: 'bad-response' })).closeClient).toBe(true);
    expect(failurePlan(f({ kind: 'not-configured' })).closeClient).toBe(true);
    expect(failurePlan(f({ kind: 'update-needed' })).closeClient).toBe(true);
    expect(failurePlan(f({ kind: 'server', code: ERR_SIM_MISMATCH, retryAfterSec: 0, status: 0 })).closeClient).toBe(true);
  });

  it('keeps the connection for busy and generic server failures', () => {
    expect(failurePlan(f({ kind: 'server', code: ERR_BUSY, retryAfterSec: 0, status: 0 })).closeClient).toBe(false);
    expect(failurePlan(f({ kind: 'server', code: ERR_NO_ROOM, retryAfterSec: 0, status: 0 })).closeClient).toBe(false);
  });

  it('shows resting as failed', () => {
    const p = failurePlan(f({ kind: 'resting', retryAfterSec: 30 }));
    expect(p.state).toBe('failed');
    expect(p.closeClient).toBe(false);
  });

  it('maps update-needed to the update state and words', () => {
    const p = failurePlan(f({ kind: 'update-needed' }));
    expect(p.state).toBe('update');
    expect(p.text).toBe(UPDATE_TEXT);
  });
});

describe('rejectState', () => {
  it('a simVersion reject means update', () => {
    expect(rejectState('simVersion')).toEqual({ state: 'update', text: rejectText('simVersion') });
  });
  it('any other reject is failed', () => {
    expect(rejectState('hash')).toEqual({ state: 'failed', text: rejectText('hash') });
    expect(rejectState(undefined).state).toBe('failed');
  });
});

describe('restSeconds', () => {
  it('rounds up and never goes under 1', () => {
    expect(restSeconds(0)).toBe(1);
    expect(restSeconds(-5)).toBe(1);
    expect(restSeconds(1000)).toBe(1);
    expect(restSeconds(1001)).toBe(2);
  });
  it('restText embeds the whole seconds', () => {
    expect(restText(1001)).toBe(restText(2000));
    expect(restText(0)).toBe(restText(1000));
  });
});
