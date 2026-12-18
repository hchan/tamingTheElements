import { describe, expect, it } from 'vitest';
import { StunRunCounter } from '../../tools/sim/stun-run';

describe('StunRunCounter: edges', () => {
  it('starts at zero and unstunned ticks report no ended run', () => {
    const c = new StunRunCounter();
    expect([c.longestW, c.longestGame]).toEqual([0, 0]);
    expect(c.tick(false, 1)).toBe(0);
    expect(c.tick(false, 2)).toBe(0);
    expect([c.longestW, c.longestGame]).toEqual([0, 0]);
  });
  it('a one-tick run counts as 1 in both measures and reports 1 when it ends', () => {
    const c = new StunRunCounter();
    expect(c.tick(true, 40)).toBe(0);
    expect([c.longestW, c.longestGame]).toEqual([1, 1]);
    expect(c.tick(false, 41)).toBe(1);
    expect(c.tick(false, 42)).toBe(0);
  });
  it('a later, longer run replaces the longest; each ended run reports its own length', () => {
    const c = new StunRunCounter();
    for (const g of [1, 2]) c.tick(true, g);
    expect(c.tick(false, 3)).toBe(2);
    for (const g of [10, 10, 10, 11, 12]) c.tick(true, g);
    expect([c.longestW, c.longestGame]).toEqual([5, 3]);
    expect(c.tick(false, 13)).toBe(5);
    for (const g of [20, 21]) c.tick(true, g);
    expect([c.longestW, c.longestGame]).toEqual([5, 3]);
  });
  it('game length is measured from the start of the current run, not an earlier one', () => {
    const c = new StunRunCounter();
    c.tick(true, 100);
    c.tick(false, 101);
    for (const g of [500, 500, 501]) c.tick(true, g);
    expect(c.longestGame).toBe(2);
    expect(c.longestW).toBe(3);
  });
});
