import { describe, expect, it } from 'vitest';
import { nightsWithoutPass } from '../../tools/ci/slo-logic';

/** UTC epoch ms; with localOffsetMin 0 local time equals UTC, so the slot boundary is 07:00 UTC. */
const at = (d: number, h: number, m = 0): number => Date.UTC(2026, 10, d, h, m);

describe('nightsWithoutPass (07:00 local slot boundary)', () => {
  it('same slot gives 0', () => {
    expect(nightsWithoutPass(at(10, 8), at(10, 20), 0)).toBe(0);
    expect(nightsWithoutPass(at(10, 8), at(11, 6, 59), 0)).toBe(0);
  });
  it('a pass at 06:59 with now at 07:01 the same day gives 1', () => {
    expect(nightsWithoutPass(at(10, 6, 59), at(10, 7, 1), 0)).toBe(1);
  });
  it('three days apart gives 3', () => {
    expect(nightsWithoutPass(at(10, 12), at(13, 12), 0)).toBe(3);
  });
  it('a pass in the future clamps to 0', () => {
    expect(nightsWithoutPass(at(12, 12), at(10, 12), 0)).toBe(0);
  });
  it('a nonzero local offset shifts the boundary', () => {
    // +600 min: local 07:00 is 21:00 UTC the day before.
    const pass = at(10, 20, 59);
    const now = at(10, 21, 1);
    expect(nightsWithoutPass(pass, now, 600)).toBe(1);
    expect(nightsWithoutPass(pass, now, 0)).toBe(0);
  });
});
