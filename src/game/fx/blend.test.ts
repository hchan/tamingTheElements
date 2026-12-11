import { describe, expect, it } from 'vitest';
import { BLEND_ADD } from './blend';

describe('BLEND_ADD', () => {
  // Phaser needs a browser window at import time, so the unit project cannot load it: the value is pinned here.
  // Phaser.BlendModes.ADD is 1 (NORMAL 0, ADD 1, MULTIPLY 2, SCREEN 3).
  it('is Phaser.BlendModes.ADD (1)', () => {
    expect(BLEND_ADD).toBe(1);
  });
});
