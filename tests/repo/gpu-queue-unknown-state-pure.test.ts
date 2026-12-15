import { describe, expect, it } from 'vitest';
import { POLL_MS_QUEUED, isUnknownStateError, unknownStateMessage } from '../../tools/gpu-queue/client-pure';

describe('isUnknownStateError', () => {
  it('is true for the real give-up message', () => {
    expect(isUnknownStateError(unknownStateMessage('j1', 'weird'))).toBe(true);
  });
  it('is true when both halves are embedded in other text', () => {
    expect(isUnknownStateError('x: server reports unrecognised state "?" 3 polls; treating it as lost (y)')).toBe(true);
  });
  it('is false for the first half alone', () => {
    expect(isUnknownStateError('server reports unrecognised state "x"')).toBe(false);
  });
  it('is false for the second half alone', () => {
    expect(isUnknownStateError('job 1: treating it as lost')).toBe(false);
  });
  it('is false for other errors and empty text', () => {
    expect(isUnknownStateError('ssh: connection refused')).toBe(false);
    expect(isUnknownStateError('')).toBe(false);
  });
});

describe('POLL_MS_QUEUED', () => {
  it('is 10 seconds', () => {
    expect(POLL_MS_QUEUED).toBe(10_000);
  });
});
