import { describe, expect, it } from 'vitest';
import { COUNTER_SWAP_COST } from '../../data/arcade-counter-swap';
import { Cmd } from '../../sim/commands';
import type { ArcadeView } from '../agent';
import { AI_EASY, AI_HARD, AI_NORMAL } from './arcade-ai-knobs';
import { counterSwap } from './arcade-counter-swap';
import { view } from './arcade-test-kit';

const OK = { selfBlockStun: 1, meter: COUNTER_SWAP_COST, partnerPm: 0, tagIn: 0 };
const run = (over: Partial<ArcadeView>, lvl: 0 | 1 | 2 = AI_NORMAL, ai = true, sim = true, cmd = Cmd.guard): number => {
  const v = view({ ...OK, ...over });
  return counterSwap(lvl, v, v.arcade as ArcadeView, cmd, ai, sim);
};

describe('counterSwap audit 1218at', () => {
  it('swaps at every threshold edge (stun 1, meter at cost, bench 0, tag ready) and keeps other bits', () => {
    expect(COUNTER_SWAP_COST).toBeGreaterThan(0);
    expect(run({})).toBe(Cmd.guard | Cmd.swap1);
    expect(run({}, AI_HARD, true, true, Cmd.guard | Cmd.left)).toBe(Cmd.guard | Cmd.left | Cmd.swap1);
    expect(run({ selfBlockStun: 0 })).toBe(Cmd.guard);
    expect(run({ selfBlockStun: undefined })).toBe(Cmd.guard);
    expect(run({ meter: COUNTER_SWAP_COST - 1 })).toBe(Cmd.guard);
    expect(run({ partnerPm: -1 })).toBe(Cmd.guard);
    expect(run({ tagIn: 1 })).toBe(Cmd.guard);
  });

  it('is inert with either flag off or at Easy, and defaults to dark', () => {
    expect(run({}, AI_NORMAL, false, true)).toBe(Cmd.guard);
    expect(run({}, AI_NORMAL, true, false)).toBe(Cmd.guard);
    expect(run({}, AI_EASY)).toBe(Cmd.guard);
    const v = view(OK);
    expect(counterSwap(AI_HARD, v, v.arcade as ArcadeView, Cmd.guard)).toBe(Cmd.guard);
  });
});
