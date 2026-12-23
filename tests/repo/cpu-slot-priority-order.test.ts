import { describe, expect, it } from 'vitest';
import { PRIORITY_MAX_DEFER_MS, shouldDefer } from '../../tools/ci/cpu-slot';

describe('cpu-slot priority ordering (shouldDefer)', () => {
  const high = (pid: number, at: number) => ({ pid, at });
  it('a normal waiter yields to a live high waiter, until the defer cap', () => {
    const self = { pid: 5, at: 0, high: false };
    expect(shouldDefer(self, [high(9, 100)], 1000)).toBe(true);
    expect(shouldDefer(self, [high(9, 100)], PRIORITY_MAX_DEFER_MS)).toBe(false);
    expect(shouldDefer(self, [], 1000)).toBe(false);
  });
  it('a high waiter ignores normal waiters and goes first when oldest (FIFO within high)', () => {
    expect(shouldDefer({ pid: 5, at: 50, high: true }, [], 0)).toBe(false);
    expect(shouldDefer({ pid: 5, at: 50, high: true }, [high(9, 60)], 0)).toBe(false);
    expect(shouldDefer({ pid: 5, at: 50, high: true }, [high(9, 40)], 0)).toBe(true);
    expect(shouldDefer({ pid: 5, at: 50, high: true }, [high(3, 50)], 0)).toBe(true);
    expect(shouldDefer({ pid: 5, at: 50, high: true }, [high(7, 50)], 0)).toBe(false);
  });
  it('a high waiter never ages out of its FIFO turn', () => {
    expect(shouldDefer({ pid: 5, at: 50, high: true }, [high(9, 40)], PRIORITY_MAX_DEFER_MS * 3)).toBe(true);
  });
});
