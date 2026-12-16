import { describe, expect, it } from 'vitest';
import { showMenuVersionStamp, versionStamp } from './version';

describe('versionStamp', () => {
  it('formats version and commit', () => {
    expect(versionStamp({ VITE_APP_VERSION: '0.1.0', VITE_APP_COMMIT: 'abc1234' })).toBe('v0.1.0 (abc1234)');
  });

  it('falls back when not injected', () => {
    expect(versionStamp({})).toBe('vdev (unknown)');
    expect(versionStamp({ VITE_APP_VERSION: 3, VITE_APP_COMMIT: 7 })).toBe('vdev (unknown)');
  });
});

describe('showMenuVersionStamp', () => {
  it('shows in dev and test builds only', () => {
    expect(showMenuVersionStamp({ DEV: true, MODE: 'development' })).toBe(true);
    expect(showMenuVersionStamp({ DEV: false, MODE: 'test' })).toBe(true);
    expect(showMenuVersionStamp({ DEV: false, MODE: 'production' })).toBe(false);
    expect(showMenuVersionStamp({ MODE: 'production' })).toBe(false);
    expect(showMenuVersionStamp({ DEV: false, MODE: 'staging' })).toBe(false);
  });
});
