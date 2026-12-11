import { describe, expect, it } from 'vitest';
import { EXIT_NOT_RUN } from '../../tools/ci/mq-rc';
import { DEFAULT_WAIT_MIN, EXIT_WAIT_SKIPPED, findResult } from '../../tools/ci/mq-wait-pure';

describe('mq-wait-pure constants and skip line', () => {
  it('EXIT_WAIT_SKIPPED is EXIT_NOT_RUN', () => {
    expect(EXIT_WAIT_SKIPPED).toBe(EXIT_NOT_RUN);
  });
  it('a skip line gives the skipped rc for its own branch', () => {
    expect(findResult('mq: skip b (0 ahead or missing)', 'b')?.rc).toBe(EXIT_WAIT_SKIPPED);
  });
  it('a skip line for another branch gives undefined', () => {
    expect(findResult('mq: skip c (0 ahead or missing)', 'b')).toBeUndefined();
  });
  it('DEFAULT_WAIT_MIN is 15', () => {
    expect(DEFAULT_WAIT_MIN).toBe(15);
  });
});
