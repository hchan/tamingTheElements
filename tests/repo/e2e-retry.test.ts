import { describe, expect, it } from 'vitest';
import { retryOn89, retryOpts } from '../../tools/ci/e2e-retry';

const mk = (codes: number[], retries = 3) => {
  const calls: number[] = [];
  const logs: string[] = [];
  const o = { ...retryOpts({ TTE_E2E_RETRY_89: String(retries) }, (s) => { calls.push(-s); return Promise.resolve(); }, (l) => logs.push(l)) };
  let i = 0;
  const attempt = () => { calls.push(i); return Promise.resolve(codes[Math.min(i++, codes.length - 1)] as number); };
  return { o, attempt, calls, logs };
};

describe('retryOn89', () => {
  it('89 then 0 retries once and returns 0', async () => {
    const t = mk([89, 0]);
    expect(await retryOn89(t.attempt, t.o)).toBe(0);
    expect(t.logs).toHaveLength(1);
  });
  it('does not retry other failures', async () => {
    const t = mk([1, 0]);
    expect(await retryOn89(t.attempt, t.o)).toBe(1);
    expect(t.logs).toHaveLength(0);
  });
  it('gives up at the cap with 89', async () => {
    const t = mk([89], 2);
    expect(await retryOn89(t.attempt, t.o)).toBe(89);
    expect(t.logs).toHaveLength(2);
  });
  it('0 disables and bad env falls back to defaults', async () => {
    const t = mk([89], 0);
    expect(await retryOn89(t.attempt, t.o)).toBe(89);
    expect(retryOpts({ TTE_E2E_RETRY_89: 'x' }, () => Promise.resolve(), () => {}).retries).toBe(3);
  });
});
