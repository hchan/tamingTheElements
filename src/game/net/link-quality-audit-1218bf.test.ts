import { describe, expect, it } from 'vitest';
import { STALL_MIN_UPDATES, linkLine, linkQuality, medianRtt } from './link-quality';

describe('link-quality audit 1218bf', () => {
  it('grades round trip at exact boundaries', () => {
    expect(linkQuality(99)).toBe('good');
    expect(linkQuality(100)).toBe('fair');
    expect(linkQuality(199)).toBe('fair');
    expect(linkQuality(200)).toBe('poor');
  });
  it('grades stall share at exact boundaries and ignores it under the minimum updates', () => {
    expect(linkQuality(10, { updates: 1000, stalls: 9 })).toBe('good');
    expect(linkQuality(10, { updates: 1000, stalls: 10 })).toBe('fair');
    expect(linkQuality(10, { updates: 1000, stalls: 49 })).toBe('fair');
    expect(linkQuality(10, { updates: 1000, stalls: 50 })).toBe('poor');
    expect(STALL_MIN_UPDATES).toBe(250);
    expect(linkQuality(10, { updates: 249, stalls: 249 })).toBe('good');
    expect(linkQuality(10, { updates: 250, stalls: 250 })).toBe('poor');
  });
  it('lets the worse of round trip and stalls win', () => {
    expect(linkQuality(150, { updates: 1000, stalls: 60 })).toBe('poor');
    expect(linkQuality(250, { updates: 1000, stalls: 0 })).toBe('poor');
    expect(linkQuality(150, { updates: 1000, stalls: 0 })).toBe('fair');
  });
  it('takes the lower-middle median without mutating the input, and formats the line', () => {
    const s = [30, 10, 20, 40];
    expect(medianRtt(s)).toBe(20);
    expect(s).toEqual([30, 10, 20, 40]);
    expect(medianRtt([300, 5, 6, 7, 8])).toBe(7);
    expect(medianRtt([])).toBeUndefined();
    expect(linkLine(47.6)).toBe('Link: good, 48 ms');
    expect(linkLine(0)).toBe('Link: measuring...');
    expect(linkLine(Infinity)).toBe('Link: measuring...');
    expect(linkLine(undefined)).toBe('Link: measuring...');
  });
});
