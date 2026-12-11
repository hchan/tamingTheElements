import { describe, expect, it } from 'vitest';
import { MOTE_KEY, VIGNETTE_KEY } from './texture-keys';
import textureKeysSrc from './texture-keys.ts?raw';

describe('texture keys', () => {
  it('pins the exact values', () => {
    expect(VIGNETTE_KEY).toBe('tte:vignette');
    expect(MOTE_KEY).toBe('tte:mote');
  });

  it('keys are distinct and namespaced', () => {
    expect(VIGNETTE_KEY).not.toBe(MOTE_KEY);
    expect(VIGNETTE_KEY.startsWith('tte:')).toBe(true);
    expect(MOTE_KEY.startsWith('tte:')).toBe(true);
  });

  it('stays a leaf module (no imports)', () => {
    expect(textureKeysSrc.split('\n').filter((l) => l.startsWith('import'))).toEqual([]);
  });
});
