import { describe, expect, it } from 'vitest';
import { friendlyMessage } from '../../game/net/ws/failure-text';

const generic = friendlyMessage({ kind: 'server', code: 0, retryAfterSec: 0, status: 500 });

describe('friendlyMessage for HTTP refusals', () => {
  it('names rate limiting for HTTP 429', () => {
    const m = friendlyMessage({ kind: 'server', code: 0, retryAfterSec: 0, status: 429 });
    expect(m).not.toBe(generic);
    expect(m).toMatch(/too many/i);
  });
  it('names the wrong page for HTTP 403 without an error code', () => {
    const m = friendlyMessage({ kind: 'server', code: 0, retryAfterSec: 0, status: 403 });
    expect(m).not.toBe(generic);
    expect(m).toMatch(/does not accept this page/i);
  });
  it('keeps the code-specific words when a code is present', () => {
    expect(friendlyMessage({ kind: 'server', code: 9, retryAfterSec: 0, status: 403 })).toContain('Wait a moment');
  });
});
