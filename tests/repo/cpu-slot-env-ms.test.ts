import { describe, expect, it } from 'vitest';
import { CPU_POLL_MS, CPU_WAIT_TIMEOUT_MS, loadWaitMs, slotWaitMs } from '../../tools/ci/cpu-slot';

describe('cpu-slot env millisecond values', () => {
  const cmd = ['true'];
  it('falls back to the defaults for non-numeric, empty, zero and negative values', () => {
    for (const bad of ['abc', '', '0', '-5']) {
      const w = slotWaitMs({ TTE_CPU_SLOT_POLL_MS: bad, TTE_CPU_SLOT_TIMEOUT_MS: bad, TTE_CPU_LOAD_TIMEOUT_MS: bad }, cmd, process.cwd());
      expect(w.pollMs).toBe(CPU_POLL_MS);
      expect(w.timeoutMs).toBe(CPU_WAIT_TIMEOUT_MS);
      expect(w.loadTimeoutMs).toBe(loadWaitMs(cmd, process.cwd(), {}));
    }
  });
  it('uses positive numbers as given', () => {
    const w = slotWaitMs({ TTE_CPU_SLOT_POLL_MS: '5', TTE_CPU_SLOT_TIMEOUT_MS: '30', TTE_CPU_LOAD_TIMEOUT_MS: '7' }, cmd, process.cwd());
    expect([w.pollMs, w.timeoutMs, w.loadTimeoutMs]).toEqual([5, 30, 7]);
  });
});
