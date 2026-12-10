import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CPU_ADAPTIVE_LOAD1, slotCount } from '../../tools/ci/cpu-slot';

describe('cpu-slot default documented', () => {
  it('slotCount default is 2, 3 under the adaptive load1', () => {
    expect(slotCount({})).toBe(2);
    expect(slotCount({}, 0)).toBe(3);
    expect(slotCount({}, CPU_ADAPTIVE_LOAD1)).toBe(2);
  });
  it.each(['docs/OPTIMISTIC-CI.md', 'docs/TESTING.md'])('%s mentions the adaptive third slot', (f) => {
    expect(readFileSync(f, 'utf8')).toContain(`load1 < ${String(CPU_ADAPTIVE_LOAD1)}`);
  });
});
