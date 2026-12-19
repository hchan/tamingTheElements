import { describe, expect, it } from 'vitest';
import { shouldRequeueTimeout, TIMEOUT_REQUEUED_LINE, TIMEOUT_RC } from '../../tools/ci/pc-gate-requeue';

const SHA = 'abc123';

describe('pc-gate-requeue', () => {
  it('pins the timeout rc and the status line', () => {
    expect(TIMEOUT_RC).toBe(124);
    expect(TIMEOUT_REQUEUED_LINE).toBe('pc-gate: timeout, requeued');
  });

  it('requeues a first timeout of a sha (never requeued, or requeued a different sha)', () => {
    expect(shouldRequeueTimeout({ rc: 124, sha: SHA, requeuedSha: undefined })).toBe(true);
    expect(shouldRequeueTimeout({ rc: 124, sha: SHA, requeuedSha: null })).toBe(true);
    expect(shouldRequeueTimeout({ rc: 124, sha: SHA, requeuedSha: 'other' })).toBe(true);
  });

  it('does not requeue a second timeout of the same sha (no loop)', () => {
    expect(shouldRequeueTimeout({ rc: 124, sha: SHA, requeuedSha: SHA })).toBe(false);
  });

  it('does not requeue other exit codes', () => {
    for (const rc of [0, 1, 7, 123, 125, undefined]) {
      expect(shouldRequeueTimeout({ rc, sha: SHA, requeuedSha: undefined })).toBe(false);
    }
  });

  it('does not requeue without a sha', () => {
    expect(shouldRequeueTimeout({ rc: 124, sha: null, requeuedSha: undefined })).toBe(false);
    expect(shouldRequeueTimeout({ rc: 124, sha: '', requeuedSha: undefined })).toBe(false);
  });
});
