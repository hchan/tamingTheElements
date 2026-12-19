import { describe, expect, it } from 'vitest';
import { showMenuVersionStamp, versionStamp } from './version';

describe('version audit 1218j', () => {
  it('each field falls back independently', () => {
    expect(versionStamp({ VITE_APP_VERSION: '1.2.3' })).toBe('v1.2.3 (unknown)');
    expect(versionStamp({ VITE_APP_COMMIT: 'abc' })).toBe('vdev (abc)');
    expect(versionStamp({ VITE_APP_VERSION: '', VITE_APP_COMMIT: '' })).toBe('v ()');
  });
  it('stamp needs strict DEV true or MODE test', () => {
    expect(showMenuVersionStamp({ DEV: 'true', MODE: 'production' })).toBe(false);
    expect(showMenuVersionStamp({ DEV: 1, MODE: 'Test' })).toBe(false);
    expect(showMenuVersionStamp({ DEV: true })).toBe(true);
    expect(showMenuVersionStamp({ MODE: 'test' })).toBe(true);
  });
});
