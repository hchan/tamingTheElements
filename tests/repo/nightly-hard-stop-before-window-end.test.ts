import { describe, expect, it } from 'vitest';
import { HARD_STOP_HOUR, HARD_STOP_MINUTE } from '../../tools/ci/nightly-flake';
import { WINDOW_END_MIN } from '../../tools/ci/pc-gate-logic';

const HARD_STOP_MIN = HARD_STOP_HOUR * 60 + HARD_STOP_MINUTE;

describe('nightly hard stop vs PC gate window end', () => {
  it('pins the hard stop at 06:30', () => {
    expect(HARD_STOP_HOUR).toBe(6);
    expect(HARD_STOP_MINUTE).toBe(30);
    expect(HARD_STOP_MIN).toBe(390);
  });

  it('is strictly before the window end', () => {
    expect(HARD_STOP_MIN).toBeLessThan(WINDOW_END_MIN);
  });
});
