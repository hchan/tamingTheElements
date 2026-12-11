import { describe, expect, it } from 'vitest';
import { POLL_MS_CEIL, POLL_MS_FLOOR, pollMsOf } from '../../tools/gpu-queue/client';

const of = (v: string | undefined): number => pollMsOf({ TTE_JOBS_POLL_MS: v });

describe('pollMsOf', () => {
  it('uses decimal digits at or above the floor', () => {
    expect(of('500')).toBe(500);
    expect(of(String(POLL_MS_FLOOR))).toBe(POLL_MS_FLOOR);
  });
  it('falls back to 2000 for unset, junk, negative, hex, exponent, tiny values', () => {
    for (const v of [undefined, '', '-5', '0x10', '1e1', '0', '99', '1.5e3', ' 500', 'abc']) expect(of(v)).toBe(2000);
  });
  it('accepts the timer limit and falls back to 2000 above it', () => {
    expect(POLL_MS_CEIL).toBe(2_147_483_647);
    expect(of('2147483647')).toBe(2_147_483_647);
    for (const v of ['2147483648', '3000000000', '9'.repeat(30)]) expect(of(v)).toBe(2000);
  });
});
