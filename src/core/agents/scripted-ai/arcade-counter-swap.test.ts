import { describe, expect, it } from 'vitest';
import { COUNTER_SWAP_COST } from '../../data/arcade-counter-swap';
import type { ArcadeView } from '../agent';
import { Cmd } from '../../sim/commands';
import { AI_EASY, AI_HARD, AI_NORMAL } from './arcade-ai-knobs';
import { counterSwap } from './arcade-counter-swap';
import { view } from './arcade-test-kit';

const arc = (v: ReturnType<typeof view>): ArcadeView => v.arcade as ArcadeView;
const BLOCKED = { selfBlockStun: 10, meter: COUNTER_SWAP_COST, partnerPm: 900, tagIn: 0 };

describe('counterSwap (dark)', () => {
  it('leaves the command alone with the flags off (the defaults)', () => {
    const v = view(BLOCKED);
    expect(counterSwap(AI_HARD, v, arc(v), Cmd.guard)).toBe(Cmd.guard);
  });
  it('tags out of block-stun with both flags on and enough meter', () => {
    const v = view(BLOCKED);
    for (const lvl of [AI_NORMAL, AI_HARD] as const) expect(counterSwap(lvl, v, arc(v), Cmd.guard, true, true)).toBe(Cmd.guard | Cmd.swap1);
  });
  it('needs one flag each', () => {
    const v = view(BLOCKED);
    expect(counterSwap(AI_HARD, v, arc(v), 0, true, false)).toBe(0);
    expect(counterSwap(AI_HARD, v, arc(v), 0, false, true)).toBe(0);
  });
  it('never for Easy', () => {
    const v = view(BLOCKED);
    expect(counterSwap(AI_EASY, v, arc(v), 0, true, true)).toBe(0);
  });
  it('needs block-stun, meter, a living bench and the tag ready', () => {
    for (const o of [{ selfBlockStun: 0 }, { meter: COUNTER_SWAP_COST - 1 }, { partnerPm: -1 }, { tagIn: 5 }]) {
      const v = view({ ...BLOCKED, ...o });
      expect(counterSwap(AI_HARD, v, arc(v), 0, true, true)).toBe(0);
    }
  });
});
