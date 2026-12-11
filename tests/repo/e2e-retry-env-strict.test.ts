import { describe, expect, it } from 'vitest';
import { retryOpts } from '../../tools/ci/e2e-retry';

const get = (v: string): { retries: number; waitSec: number } => {
  const o = retryOpts({ TTE_E2E_RETRY_89: v, TTE_E2E_RETRY_89_WAIT_SEC: v }, () => Promise.resolve(), () => {});
  return { retries: o.retries, waitSec: o.waitSec };
};

describe('retryOpts strict digits', () => {
  it.each([' ', '1e9', '2.7', '0x2', '1000', '-1', ''])('%j gives the defaults', (v) => {
    expect(get(v)).toEqual({ retries: 3, waitSec: 120 });
  });
  it('0 disables and 5 gives 5', () => {
    expect(get('0')).toEqual({ retries: 0, waitSec: 0 });
    expect(get('5')).toEqual({ retries: 5, waitSec: 5 });
  });
});
