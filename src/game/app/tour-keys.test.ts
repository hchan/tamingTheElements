import { describe, expect, it } from 'vitest';
import * as keys from './tour-keys';

describe('tour-keys exports', () => {
  it('pins the module surface', () => {
    expect(Object.keys(keys).sort()).toEqual(['SPLASH_MS', 'listenEscape']);
    expect(keys.SPLASH_MS).toBe(1200);
    expect(typeof keys.listenEscape).toBe('function');
    expect(keys.listenEscape.length).toBe(2);
  });
});
