import { describe, expect, it } from 'vitest';
import {
  LINK_FAIR_RTT_MS,
  LINK_FAIR_STALL_SHARE,
  LINK_POOR_RTT_MS,
  LINK_POOR_STALL_SHARE,
  STALL_MIN_UPDATES,
  linkLine,
  linkQuality,
  medianRtt,
} from './link-quality';

describe('link quality words', () => {
  it('grades by round trip', () => {
    expect(linkQuality(48)).toBe('good');
    expect(linkQuality(LINK_FAIR_RTT_MS - 1)).toBe('good');
    expect(linkQuality(LINK_FAIR_RTT_MS)).toBe('fair');
    expect(linkQuality(LINK_POOR_RTT_MS - 1)).toBe('fair');
    expect(linkQuality(LINK_POOR_RTT_MS)).toBe('poor');
  });

  it('the worse of round trip and stall share wins', () => {
    expect(linkQuality(30, { updates: 1000, stalls: 5 })).toBe('good');
    expect(linkQuality(30, { updates: 1000, stalls: 10 })).toBe('fair');
    expect(linkQuality(30, { updates: 1000, stalls: 50 })).toBe('poor');
    expect(linkQuality(150, { updates: 0, stalls: 0 })).toBe('fair');
    expect(linkQuality(30, { updates: 100, stalls: 50 })).toBe('good');
  });

  it('the stall-rate floor starts at exactly STALL_MIN_UPDATES', () => {
    expect(linkQuality(30, { updates: STALL_MIN_UPDATES - 1, stalls: 25 })).toBe('good');
    expect(linkQuality(30, { updates: STALL_MIN_UPDATES, stalls: 25 })).toBe('poor');
  });

  it('the stall share grades at exactly LINK_FAIR_STALL_SHARE and LINK_POOR_STALL_SHARE', () => {
    const updates = 1000;
    const fair = Math.round(updates * LINK_FAIR_STALL_SHARE);
    const poor = Math.round(updates * LINK_POOR_STALL_SHARE);
    expect(linkQuality(30, { updates, stalls: fair })).toBe('fair');
    expect(linkQuality(30, { updates, stalls: fair - 1 })).toBe('good');
    expect(linkQuality(30, { updates, stalls: poor })).toBe('poor');
    expect(linkQuality(30, { updates, stalls: poor - 1 })).toBe('fair');
  });

  it('the line has words and a rounded number, and a placeholder before the first pong', () => {
    expect(linkLine(48.4)).toBe('Link: good, 48 ms');
    expect(linkLine(250, { updates: 10, stalls: 0 })).toBe('Link: poor, 250 ms');
    expect(linkLine(undefined)).toBe('Link: measuring...');
  });

  it('non-finite or non-positive round trips read as measuring', () => {
    for (const bad of [NaN, Infinity, -Infinity, -5, 0]) {
      expect(linkLine(bad)).toBe('Link: measuring...');
    }
  });

  it('smooths over a median so one slow sample never reads poor', () => {
    expect(medianRtt([])).toBeUndefined();
    expect(medianRtt([26, 300, 24, 27, 25])).toBe(26);
    expect(linkLine(medianRtt([26, 900, 24]))).toBe('Link: good, 26 ms');
    expect(medianRtt([40, 400])).toBe(40);
  });
});
