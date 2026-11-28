import { describe, expect, it } from 'vitest';
import { bestWindow } from '../e2e/support/frame-stats';

const w = (avgMs: number, frames = 120) => ({ frames, avgMs, longFrames: 0 });

describe('bestWindow', () => {
  it('ignores load bursts: one calm window among slow ones wins', () => {
    expect(bestWindow([w(400), w(380), w(19), w(500), w(300)]).avgMs).toBe(19);
  });
  it('still reports a real regression: every window slow', () => {
    expect(bestWindow([w(400), w(380), w(300), w(500), w(320)]).avgMs).toBe(300);
  });
  it('skips empty windows while any window has frames', () => {
    expect(bestWindow([w(8000, 0), w(40)]).avgMs).toBe(40);
    expect(bestWindow([w(8000, 0), w(8000, 0)]).frames).toBe(0);
  });
  it('rejects an empty list', () => {
    expect(() => bestWindow([])).toThrow();
  });
});
