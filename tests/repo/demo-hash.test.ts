import { createMatch, hash, step } from '@core/index';
import { expect, it } from 'vitest';
import { DEMO_SETUP } from '../../src/game/scenes/arena-logic';
import { HASH_AFTER_50 } from '../e2e/support/demo-hash';

// idea sim192-browser-reds-1229: SIM 192 moved this number and only the browser run noticed.
it('the arena demo hash the browser specs expect is the one the sim gives', () => {
  const world = createMatch(DEMO_SETUP);
  for (let i = 0; i < 50; i++) step(world, [0, 0]);
  expect(hash(world.state)).toBe(HASH_AFTER_50);
});
