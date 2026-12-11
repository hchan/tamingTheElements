import { describe, expect, it } from 'vitest';
import { DEFAULT_HOLD_MS, DEFAULT_RETRY_MS } from '../../tools/ci/e2e-hold-front';

describe('e2e-hold-front defaults', () => {
  it('pins hold and retry intervals', () => {
    expect(DEFAULT_HOLD_MS).toBe(30_000);
    expect(DEFAULT_RETRY_MS).toBe(200);
  });

  it('retries several times within the hold window', () => {
    expect(DEFAULT_RETRY_MS).toBeLessThan(DEFAULT_HOLD_MS);
    expect(DEFAULT_HOLD_MS % DEFAULT_RETRY_MS).toBe(0);
  });
});
