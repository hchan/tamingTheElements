import { describe, expect, it } from 'vitest';
import { LOOPING } from '../../tools/assets/bake-rig-sub';
import { ACTIONS } from '../../src/game/assets/sheet-spec';
import { FRAME_TIMING } from '../../src/game/assets/sheet-frames';

describe('bake-rig LOOPING', () => {
  it('matches the runtime loop flag of every action (walkBack included)', () => {
    for (const [a] of ACTIONS) expect(LOOPING.has(a), a).toBe(FRAME_TIMING[a].loop);
  });
});
