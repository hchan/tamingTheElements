import { describe, expect, it } from 'vitest';
import { NAME_MAX, NAME_MIN, NAME_STORAGE_KEY } from './display-name';

describe('display-name constants', () => {
  it('pins the length bounds and storage key', () => {
    expect(NAME_MIN).toBe(2);
    expect(NAME_MAX).toBe(16);
    expect(NAME_STORAGE_KEY).toBe('tte.displayName');
  });
});
