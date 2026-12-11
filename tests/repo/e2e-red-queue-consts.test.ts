import { describe, expect, it } from 'vitest';
import { HOLD_EXITS, MAX_REDS, MIN_GAP_MS } from '../../tools/ci/e2e-red-queue';
import { EXIT_FLAG_PC_DOWN } from '../../tools/ci/pc-flag';
import { EXIT_NO_RUNNER } from '../../tools/ci/pc-decide';

describe('e2e red queue constants', () => {
  it('HOLD_EXITS names the PC-down and no-runner exits', () => {
    expect(EXIT_FLAG_PC_DOWN).toBe(94);
    expect(EXIT_NO_RUNNER).toBe(89);
    expect(HOLD_EXITS).toContain(EXIT_FLAG_PC_DOWN);
    expect(HOLD_EXITS).toContain(EXIT_NO_RUNNER);
  });
  it('HOLD_EXITS is exactly [89, 94, 95, 96], sorted, unique, never 0 or 1', () => {
    expect([...HOLD_EXITS]).toEqual([89, 94, 95, 96]);
    expect([...HOLD_EXITS]).toEqual([...HOLD_EXITS].sort((a, b) => a - b));
    expect(new Set(HOLD_EXITS).size).toBe(HOLD_EXITS.length);
    expect(HOLD_EXITS).not.toContain(0);
    expect(HOLD_EXITS).not.toContain(1);
  });
  it('MAX_REDS is 3 and MIN_GAP_MS is one hour', () => {
    expect(MAX_REDS).toBe(3);
    expect(MIN_GAP_MS).toBe(3_600_000);
  });
});
