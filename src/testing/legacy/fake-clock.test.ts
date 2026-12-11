import { describe, expect, it } from 'vitest';
import { FakeClock } from './fake-clock';

describe('FakeClock.advance', () => {
  it('rejects negative and NaN amounts without moving the clock', () => {
    const clock = new FakeClock(1000);
    for (const bad of [-1, -Infinity, Number.NaN]) {
      expect(() => {
        clock.advance(bad);
      }).toThrow(RangeError);
    }
    expect(clock.now).toBe(1000);
  });

  it('still advances by zero and positive amounts', () => {
    const clock = new FakeClock(1000);
    let frames = 0;
    clock.onFrame(() => frames++);
    clock.advance(0);
    clock.advance(40);
    expect(clock.now).toBe(1040);
    expect(frames).toBe(2);
  });
});
