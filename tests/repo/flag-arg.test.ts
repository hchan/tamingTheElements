import { describe, expect, it } from 'vitest';
import { flagValue } from '../../tools/ci/flag-arg';

describe('flagValue', () => {
  it('returns the value after a present flag', () => {
    expect(flagValue(['--n', '5', '--kind', 'pc'], '--kind')).toBe('pc');
  });
  it('returns undefined for an absent flag', () => {
    expect(flagValue(['--n', '5'], '--kind')).toBeUndefined();
  });
  it('returns undefined for a flag in last position', () => {
    expect(flagValue(['--n', '5', '--kind'], '--kind')).toBeUndefined();
  });
});
