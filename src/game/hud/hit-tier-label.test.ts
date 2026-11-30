import { describe, expect, it } from 'vitest';
import { hitTierLine, hitTierWord } from './hit-tier-label';

describe('hitTierWord', () => {
  it('names the four tiers in order', () => {
    expect([0, 1, 2, 3].map(hitTierWord)).toEqual(['Light', 'Medium', 'Heavy', 'Super']);
  });
  it('clamps out-of-range, fractional and non-finite input', () => {
    expect(hitTierWord(-2)).toBe('Light');
    expect(hitTierWord(9)).toBe('Super');
    expect(hitTierWord(1.9)).toBe('Medium');
    expect(hitTierWord(Number.NaN)).toBe('Light');
  });
});

describe('hitTierLine', () => {
  it('is the bare tier without stun', () => {
    expect(hitTierLine(2)).toBe('Heavy hit');
    expect(hitTierLine(0, 0)).toBe('Light hit');
  });
  it('adds the stun in seconds at 50 ticks per second', () => {
    expect(hitTierLine(0, 12)).toBe('Light hit, stun 0.2s');
    expect(hitTierLine(2, 20)).toBe('Heavy hit, stun 0.4s');
  });
});
