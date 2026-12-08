import { describe, expect, it } from 'vitest';
import { FixedStepDriver } from '../loop/fixed-step-driver';
import { driverLimits, CORRECTION_DECAY, CORRECTION_MAX_PX, CORRECTION_MIN_PX, ONLINE_MAX_BATCH_EVERY, ONLINE_MAX_START_INPUT_DELAY, clientBatchEvery, startInputDelay } from './online-tuning';

describe('online-tuning', () => {
  it('clientBatchEvery passes through suggestions at or below the cap', () => {
    expect(clientBatchEvery(1)).toBe(1);
    expect(clientBatchEvery(ONLINE_MAX_BATCH_EVERY)).toBe(ONLINE_MAX_BATCH_EVERY);
  });

  it('clientBatchEvery caps a larger relay suggestion', () => {
    expect(clientBatchEvery(3)).toBe(ONLINE_MAX_BATCH_EVERY);
    expect(clientBatchEvery(100)).toBe(ONLINE_MAX_BATCH_EVERY);
  });

  it('startInputDelay keeps a low relay delay and caps a high one', () => {
    expect(startInputDelay(2)).toBe(2);
    expect(startInputDelay(ONLINE_MAX_START_INPUT_DELAY)).toBe(ONLINE_MAX_START_INPUT_DELAY);
    expect(startInputDelay(4)).toBe(ONLINE_MAX_START_INPUT_DELAY);
  });

  it('a starved online page (600 ms frame) repays the whole frame; offline keeps the 5-tick cap', () => {
    const run = (online: boolean): number => {
      let n = 0;
      const d = new FixedStepDriver({ tick: () => n++, now: () => 0, speed: 1, ...driverLimits(online) });
      d.frame(600);
      return n;
    };
    expect(run(true)).toBe(30);
    expect(run(false)).toBe(5);
  });

  it('correction smoothing constants are consistent', () => {
    expect(CORRECTION_DECAY).toBeGreaterThan(0);
    expect(CORRECTION_DECAY).toBeLessThan(1);
    expect(CORRECTION_MIN_PX).toBeLessThan(CORRECTION_MAX_PX);
  });
});
