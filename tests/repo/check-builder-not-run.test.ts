import { describe, expect, it } from 'vitest';
import { NOT_RUN_CODES, fallbackAfterPc } from '../../tools/ci/check-builder-route';

describe('check-builder NOT_RUN_CODES', () => {
  it('is exactly the unreachable (94) and busy (95) exit codes', () => {
    expect(NOT_RUN_CODES).toEqual([94, 95]);
  });

  it.each([...NOT_RUN_CODES])('code %i falls back to the Mac, never with --pc-only', (c) => {
    expect(fallbackAfterPc(c)).toBe('mac');
    expect(fallbackAfterPc(c, true)).toBeNull();
  });

  it.each([0, 1, 93, 96])('code %i never falls back', (c) => {
    expect(fallbackAfterPc(c)).toBeNull();
  });
});
