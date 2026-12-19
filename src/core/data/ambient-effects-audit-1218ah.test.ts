import { describe, expect, it } from 'vitest';
import { AMBIENT_EFFECTS } from './ambient-effects';

describe('AMBIENT_EFFECTS exact table (audit 1218ah)', () => {
  it('only rain (index 3) and wind (index 8) have non-zero rows, with exact values', () => {
    const rows = AMBIENT_EFFECTS.map((r) => [r.burnTrimEvery, r.projectileDriftEvery]);
    expect(rows).toEqual([[0, 0], [0, 0], [0, 0], [25, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 5], [0, 0]]);
  });
});
