import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const { parseMinFrames, DEFAULT_MIN_FRAMES } = createRequire(import.meta.url)('../../tools/dev/pc-frame-check.cjs') as {
  parseMinFrames: (raw: string | undefined) => number;
  DEFAULT_MIN_FRAMES: number;
};

describe('pc-frame-check MIN_FRAMES', () => {
  it('unset or empty falls back to the default', () => {
    expect(parseMinFrames(undefined)).toBe(DEFAULT_MIN_FRAMES);
    expect(parseMinFrames('')).toBe(DEFAULT_MIN_FRAMES);
  });
  it('accepts plain positive integers', () => {
    expect(parseMinFrames('1')).toBe(1);
    expect(parseMinFrames('25')).toBe(25);
  });
  it.each(['0', '-3', '1.5', '10abc', ' 10', '10 ', '0x10', '1e3', '007', 'abc', '99999999999999999999'])('rejects %j', (raw) => {
    expect(() => parseMinFrames(raw)).toThrow(/MIN_FRAMES/);
  });
});
