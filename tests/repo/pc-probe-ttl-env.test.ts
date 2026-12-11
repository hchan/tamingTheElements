import { describe, expect, it } from 'vitest';
import { MAX_PROBE_TTL_SEC, probeTtlSec } from '../../tools/ci/pc-probe';

const ENV = 'TTE_PC_PROBE_TTL_SEC';

describe('probeTtlSec', () => {
  it('defaults to 60 when unset', () => {
    expect(probeTtlSec({})).toBe(60);
  });
  it.each(['', ' ', '-5', '1e6', '0x10', '1.5', 'abc'])('%j -> 60', (v) => {
    expect(probeTtlSec({ [ENV]: v })).toBe(60);
  });
  it('accepts plain digits', () => {
    expect(probeTtlSec({ [ENV]: '30' })).toBe(30);
    expect(probeTtlSec({ [ENV]: '0' })).toBe(0);
  });
  it('clamps to the ceiling', () => {
    expect(probeTtlSec({ [ENV]: '999999' })).toBe(MAX_PROBE_TTL_SEC);
    expect(MAX_PROBE_TTL_SEC).toBe(3600);
  });
});
