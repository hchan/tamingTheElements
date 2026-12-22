import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DELAYED_HYPER_COST } from '../../data/arcade-delayed-hyper';
import type { ArcadeView } from '../agent';
import { Cmd } from '../../sim/commands';
import { AI_EASY, AI_HARD, AI_NORMAL } from './arcade-ai-knobs';
import { ARCADE_AI_HYPER_CHAIN_MIN_COMBO, ARCADE_AI_HYPER_CHAIN_ON, hyperChain } from './arcade-hyper-chain';
import { ArcadeTactics } from './arcade';
import { view } from './arcade-test-kit';

// The sim flag stays false in the data file; the flag-on case is covered here by a getter mock (as super-dhc.test.ts).
const flag = vi.hoisted(() => ({ on: false }));
// eslint-disable-next-line no-restricted-syntax -- vi.mock's importOriginal factory must be async; test-only, not sim code
vi.mock('../../data/arcade-delayed-hyper', async (orig) => {
  // eslint-disable-next-line no-restricted-syntax -- same factory
  const m = await orig<typeof import('../../data/arcade-delayed-hyper')>();
  return { ...m, get DELAYED_HYPER_ENABLED() { return flag.on; } };
});

const arc = (v: ReturnType<typeof view>): ArcadeView => v.arcade as ArcadeView;
const CHAIN = { superActive: true, freeze: 0, oppStun: 20, meter: DELAYED_HYPER_COST, partnerPm: 900, combo: ARCADE_AI_HYPER_CHAIN_MIN_COMBO, prevCmd: 0 };

beforeEach(() => { flag.on = false; });

describe('hyperChain (dark)', () => {
  it('ships off', () => {
    expect(ARCADE_AI_HYPER_CHAIN_ON).toBe(false);
  });
  it('knob off: never presses, even with the sim flag on', () => {
    flag.on = true;
    const v = view(CHAIN);
    expect(hyperChain(AI_HARD, arc(v), 0)).toBe(0);
    expect(hyperChain(AI_HARD, arc(v), 0, false, true)).toBe(0);
  });
  it('knob on, sim flag off (the default): never presses', () => {
    const v = view(CHAIN);
    expect(hyperChain(AI_HARD, arc(v), 0, true)).toBe(0);
  });
  it('both on: presses Super for Normal and Hard, keeping the other bits', () => {
    flag.on = true;
    const v = view(CHAIN);
    for (const lvl of [AI_NORMAL, AI_HARD] as const) expect(hyperChain(lvl, arc(v), Cmd.guard, true)).toBe(Cmd.guard | Cmd.super);
  });
  it('never for Easy', () => {
    flag.on = true;
    const v = view(CHAIN);
    expect(hyperChain(AI_EASY, arc(v), 0, true)).toBe(0);
  });
  it('presses only under the D12 conditions', () => {
    flag.on = true;
    const bad = [
      { superActive: false }, { freeze: 3 }, { oppStun: 0 }, { meter: DELAYED_HYPER_COST - 1 }, { partnerPm: 0 }, { partnerPm: -1 },
      { combo: ARCADE_AI_HYPER_CHAIN_MIN_COMBO - 1 }, { prevCmd: Cmd.super },
    ];
    for (const o of bad) {
      const v = view({ ...CHAIN, ...o });
      expect(hyperChain(AI_HARD, arc(v), 0, true), JSON.stringify(o)).toBe(0);
    }
  });
  it('the shipped pipeline never adds Super (knob off even with the sim flag on)', () => {
    flag.on = true;
    const t = new ArcadeTactics(AI_HARD);
    expect(t.apply(view(CHAIN), 0) & Cmd.super).toBe(0);
  });
});
