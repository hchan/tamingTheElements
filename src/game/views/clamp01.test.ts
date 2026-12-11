import { describe, expect, it } from 'vitest';
import { clamp01 } from './clamp01';
import { clamp01 as viaPoseMath } from './pose-math';

describe('clamp01', () => {
  it('clamps to 0..1 and keeps the interior', () => {
    expect([0, 1, -1, 2, 0.5].map(clamp01)).toEqual([0, 1, 0, 1, 0.5]);
  });
  it('is re-exported from pose-math', () => {
    expect(viaPoseMath).toBe(clamp01);
  });
});
