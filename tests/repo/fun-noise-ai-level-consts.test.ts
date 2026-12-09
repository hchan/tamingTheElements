import { describe, expect, it } from 'vitest';
import { AI_LEVEL_MAX, AI_LEVEL_MIN, parseFunNoiseArgs } from '../../tools/ci/fun-noise-pure';

describe('fun-noise ai-level bounds', () => {
  it('pins the documented 1..5 range', () => {
    expect(AI_LEVEL_MIN).toBe(1);
    expect(AI_LEVEL_MAX).toBe(5);
  });
  it('accepts both edges', () => {
    expect(parseFunNoiseArgs({ 'ai-level': String(AI_LEVEL_MAX) }).aiLevel).toBe(5);
    expect(parseFunNoiseArgs({ 'ai-level': String(AI_LEVEL_MIN) }).aiLevel).toBe(1);
  });
  it('rejects one past the max and names the range', () => {
    expect(() => parseFunNoiseArgs({ 'ai-level': String(AI_LEVEL_MAX + 1) })).toThrow(/1\.\.5/);
  });
});
