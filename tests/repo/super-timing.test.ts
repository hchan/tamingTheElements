import { describe, expect, it } from 'vitest';
import { superTiming } from '../../tools/sim/super-timing';

describe('tools/sim/super-timing', () => {
  it('a point-blank super lands and the damage marks are monotonic', () => {
    const r = superTiming('fiara', 'rokcore', 0);
    expect(r.first).toBeGreaterThanOrEqual(0);
    expect(r.hits).toBeGreaterThan(0);
    expect(r.by20).toBeLessThanOrEqual(r.by30);
    expect(r.by30).toBeLessThanOrEqual(r.by60);
    expect(r.by60).toBeLessThanOrEqual(r.by90);
    expect(r.by90).toBeLessThanOrEqual(r.total);
    expect(r.total).toBeLessThanOrEqual(100);
  });

  it('a huge gap never connects', () => {
    const r = superTiming('fiara', 'rokcore', 2000);
    expect(r.first).toBe(-1);
    expect(r.total).toBe(0);
  });
});
