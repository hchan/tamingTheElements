import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_SIM_FLAGS } from '../../src/core/flags';
import { characterId } from '../../src/core/data/ids';
import { Cmd } from '../../src/core/sim/commands';
import { createMatch } from '../../src/core/sim/match';
import { step } from '../../src/core/sim/step';
import { createRenderView } from '../../src/core/sim/view';
import { skipIntro } from '../../src/core/sim/systems/arcade/round-testkit';

const flag = vi.hoisted(() => ({ on: false }));
vi.mock('../../src/core/data/arcade', async (orig) => {
  const m = await orig<typeof import('../../src/core/data/arcade')>();
  return new Proxy(m, { get: (t, k) => (k === 'SUPER_JUMP_ENABLED' ? flag.on : (Reflect.get(t, k) as unknown)) });
});

function duel() {
  const world = skipIntro(createMatch({
    simVersion: 13, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('sindarosa'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  }));
  world.state.x[0] = 300; world.state.y[0] = 300; world.state.x[1] = 1500; world.state.y[1] = 900;
  return world;
}

describe('RenderArcade.superJump (the view reads a super jump, no sim change)', () => {
  it('is true for the jumper after the up+down+dash chord, false for a plain dash and the foe', () => {
    flag.on = true;
    const jump = duel();
    step(jump, [Cmd.dash | Cmd.up | Cmd.down | Cmd.right, 0]);
    const ar = createRenderView(jump).arcade();
    expect(ar?.superJump(0)).toBe(true);
    expect(ar?.superJump(1)).toBe(false);
    const plain = duel();
    step(plain, [Cmd.dash | Cmd.right, 0]);
    expect(createRenderView(plain).arcade()?.superJump(0)).toBe(false);
  });

  it('is false while the flag is dark (the chord is a plain dash)', () => {
    flag.on = false;
    const w = duel();
    step(w, [Cmd.dash | Cmd.up | Cmd.down | Cmd.right, 0]);
    expect(createRenderView(w).arcade()?.superJump(0)).toBe(false);
  });
});
