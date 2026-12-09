import { describe, expect, it } from 'vitest';
import { loadVerdict } from '../../tools/ci/load-check';

describe('load:check --cap parsing', () => {
  it.each(['abc', '0', '-3', '0x10', ''])('rejects --cap %j with an error', (bad) => {
    const v = loadVerdict(1, ['--cap', bad], 8);
    expect(v.error).toBeTypeOf('string');
    expect(v.ok).toBe(false);
  });
  it('rejects a bare --cap with no value', () => {
    expect(loadVerdict(1, ['--cap'], 8).error).toBeTypeOf('string');
  });
  it('accepts plain decimals', () => {
    expect(loadVerdict(3, ['--cap', '4'], 8)).toEqual({ load: 3, cap: 4, ok: true });
    expect(loadVerdict(3, ['--cap=2.5'], 8)).toEqual({ load: 3, cap: 2.5, ok: false });
  });
  it('uses the core count without the flag, 14 when there are no cores', () => {
    expect(loadVerdict(1, [], 8).cap).toBe(8);
    expect(loadVerdict(1, [], 0).cap).toBe(14);
  });
});
