import { describe, expect, it } from 'vitest';
import { queueEnabled, viaQueue } from '../../tools/ci/e2e-route';

describe('queue is the default for full e2e runs', () => {
  it('full lane queues with no env var', () => {
    expect(viaQueue({}, 'full')).toBe(true);
    expect(queueEnabled({})).toBe(true);
  });
  it('TTE_E2E_VIA_QUEUE=0 opts out to the direct lock path', () => {
    expect(viaQueue({ TTE_E2E_VIA_QUEUE: '0' }, 'full')).toBe(false);
  });
  it('short lanes queue too (pc-load-t5)', () => {
    expect(viaQueue({}, 'short')).toBe(true);
  });
});
