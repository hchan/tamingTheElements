import { describe, expect, it } from 'vitest';
import { FakeClock } from './fake-clock';
import { createSeededRandom } from './seeded-random';

describe('FakeClock mutation probes', () => {
  it('fires a timer due on a frame tick before the frame hooks (timers first on ties)', () => {
    const c = new FakeClock(0);
    const order: string[] = [];
    c.onFrame(() => order.push('frame'));
    c.setTimeout(() => order.push('timer'), 20);
    c.advance(20);
    expect(order).toEqual(['timer', 'frame']);
  });

  it('runs a 0 ms interval at 0 then every 1 ms (clamped to 1, not 2)', () => {
    const c = new FakeClock(0);
    let n = 0;
    c.setInterval(() => n++, 0);
    c.advance(4);
    expect(n).toBe(5);
  });

  it('runs a 0 ms timeout at the current time, not one ms later', () => {
    const c = new FakeClock(0);
    let fired = 0;
    c.setTimeout(() => fired++, 0);
    c.advance(0);
    expect(fired).toBe(1);
  });
});

describe('createSeededRandom mutation probes', () => {
  it('pins the first draws for seed 1 (15 discarded warm-up steps)', () => {
    const r = createSeededRandom(1);
    expect([r(), r()]).toEqual([0.3983332144562155, 0.9602067982777953]);
  });
});
