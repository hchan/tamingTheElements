/**
 * Walking right is the same from a pad as from the keyboard: the same fight, a foe that does nothing, one side driven by
 * the D key, the d-pad or the left stick through the real keyboard agent and the real sim.
 */
import { characterId, createMatch, DEFAULT_SIM_FLAGS, step, type MatchSetup, type ObservationView } from '@core/index';
import { describe, expect, it } from 'vitest';
import { PadButton, type PadSnapshot } from './gamepad';
import { keyInput } from './key-input-testkit';
import { KeyboardAgent } from './keyboard-agent';

const team = (slug: string) => [{ character: characterId(slug), xp: 20 }];
const SETUP: MatchSetup = {
  simVersion: 1, seed: 0x5eed, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
  p1: team('sindarosa'), p2: team('rokcore'),
};

const snapshot = (dpadRight: boolean, stickX: number): PadSnapshot => ({
  connected: true,
  axes: [stickX, 0, 0, 0],
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: dpadRight && i === PadButton.dpadRight, value: dpadRight && i === PadButton.dpadRight ? 1 : 0 })),
});

/** The hero's x after every tick of holding right. */
function walk(input: 'key' | 'dpad' | 'stick'): number[] {
  const world = createMatch(SETUP);
  const pad = input === 'key' ? null : snapshot(input === 'dpad', input === 'stick' ? 1 : 0);
  const agent = new KeyboardAgent({ capturable: () => false, cheatsEnabled: false, arcade: true, gamepad: () => pad });
  if (input === 'key') agent.handle(keyInput('down', 'KeyD'));
  return Array.from({ length: 150 }, () => {
    step(world, [agent.observe({} as ObservationView), 0]);
    return world.state.x[0] ?? 0;
  });
}

describe('walking right from a pad', () => {
  const keys = walk('key');

  it('the D key walks the hero right', () => {
    expect((keys.at(-1) ?? 0) - (keys[0] ?? 0)).toBeGreaterThan(100);
  });

  it.each(['dpad', 'stick'] as const)('the %s moves exactly as the D key does, tick for tick', (input) => {
    expect(walk(input)).toEqual(keys);
  });
});
