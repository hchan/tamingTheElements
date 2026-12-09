import { describe, expect, it } from 'vitest';
import { currentPlatform } from '../../tools/ci/platform';

describe('currentPlatform', () => {
  it('returns TTE_PLATFORM when set', () => {
    expect(currentPlatform({ TTE_PLATFORM: 'linux' })).toBe('linux');
  });
  it('falls back to process.platform when unset', () => {
    expect(currentPlatform({})).toBe(process.platform);
  });
  it('returns an empty TTE_PLATFORM as-is (?? does not fall through)', () => {
    expect(currentPlatform({ TTE_PLATFORM: '' })).toBe('');
  });
});
