import { describe, expect, it } from 'vitest';
import { hitTierLine, hitTierWord } from './hit-tier-label';

describe('hit-tier-label audit 1218ar', () => {
  it('truncates fractions toward zero and clamps infinities', () => {
    expect(hitTierWord(3.9)).toBe('Super');
    expect(hitTierWord(-0.5)).toBe('Light');
    expect(hitTierWord(2.99)).toBe('Heavy');
    expect(hitTierWord(Number.POSITIVE_INFINITY)).toBe('Light');
    expect(hitTierWord(Number.NEGATIVE_INFINITY)).toBe('Light');
  });
  it('rounds stun up at the tenth boundary and prints one decimal', () => {
    expect(hitTierLine(3, 5)).toBe('Super hit, stun 0.1s');
    expect(hitTierLine(3, 6)).toBe('Super hit, stun 0.2s');
    expect(hitTierLine(1, 100)).toBe('Medium hit, stun 2.0s');
    expect(hitTierLine(1, 0.5)).toBe('Medium hit, stun 0.1s');
  });
  it('omits negative and infinite stun', () => {
    expect(hitTierLine(1, -3)).toBe('Medium hit');
    expect(hitTierLine(1, Number.NEGATIVE_INFINITY)).toBe('Medium hit');
  });
});
