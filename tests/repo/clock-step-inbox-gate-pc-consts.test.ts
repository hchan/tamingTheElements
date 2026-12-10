import { describe, expect, it } from 'vitest';
import { CLOCK_STEP_THRESHOLD_MS } from '../../tools/ci/clock-step';
import { INBOX_MAX_FILES } from '../../tools/ci/e2e-red-inbox';
import { EXIT_PC_NOT_RUN } from '../../tools/ci/gate-pc';

describe('ci tool constants', () => {
  it('CLOCK_STEP_THRESHOLD_MS is 2000 ms', () => {
    expect(CLOCK_STEP_THRESHOLD_MS).toBe(2000);
    expect(Number.isInteger(CLOCK_STEP_THRESHOLD_MS)).toBe(true);
  });
  it('INBOX_MAX_FILES is 10', () => {
    expect(INBOX_MAX_FILES).toBe(10);
    expect(Number.isInteger(INBOX_MAX_FILES)).toBe(true);
  });
  it('EXIT_PC_NOT_RUN is 94 (pcNotRunExit is covered in gate-pc.test.ts)', () => {
    expect(EXIT_PC_NOT_RUN).toBe(94);
    expect(Number.isInteger(EXIT_PC_NOT_RUN)).toBe(true);
  });
});
