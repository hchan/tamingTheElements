import { describe, expect, it } from 'vitest';
import { castLockOf } from './cast-lock';

describe('castLockOf (mutation audit)', () => {
  it('labels with the time LEFT, not the total', () => {
    expect(castLockOf(25, 60)?.label).toBe('SILENCED 0.5s');
    expect(castLockOf(60, 25)?.label).toBe('SILENCED 1.2s');
  });
});
