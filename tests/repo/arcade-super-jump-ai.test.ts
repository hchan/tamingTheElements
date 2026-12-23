import { describe, expect, it, vi } from 'vitest';
import { Cmd } from '../../src/core/sim/commands';
import { type ArcadeAiLevel, AI_EASY, AI_HARD, AI_NORMAL, ARCADE_AI_SUPER_JUMP_CHANCE_PM, ARCADE_AI_SUPER_JUMP_MAX_PX, ARCADE_AI_SUPER_JUMP_MIN_PX, ARCADE_AI_SUPER_JUMP_ON } from '../../src/core/agents/scripted-ai/arcade-ai-knobs';
import { ArcadeTactics } from '../../src/core/agents/scripted-ai/arcade';
import { fighter, shotIn, view } from '../../src/core/agents/scripted-ai/arcade-test-kit';
import { superJump } from '../../src/core/agents/scripted-ai/arcade-super-jump';

const flags = vi.hoisted(() => ({ ai: false, sim: false }));
vi.mock('../../src/core/agents/scripted-ai/arcade-ai-knobs', async (orig) => {
  const m = await orig<typeof import('../../src/core/agents/scripted-ai/arcade-ai-knobs')>();
  return new Proxy(m, { get: (t, k) => (k === 'ARCADE_AI_SUPER_JUMP_ON' ? flags.ai : (Reflect.get(t, k) as unknown)) });
});
vi.mock('../../src/core/data/arcade', async (orig) => {
  const m = await orig<typeof import('../../src/core/data/arcade')>();
  return new Proxy(m, { get: (t, k) => (k === 'SUPER_JUMP_ENABLED' ? flags.sim : (Reflect.get(t, k) as unknown)) });
});

const LEAP = Cmd.dash | Cmd.up | Cmd.down | Cmd.right;
/** Foe `gap` px (centre to centre along x) to the right of the default hero. */
const far = (gap: number, arcade = {}) => view(arcade, 0, fighter(200, 300), fighter(200 + gap, 300));
const mid = Math.floor((ARCADE_AI_SUPER_JUMP_MIN_PX + ARCADE_AI_SUPER_JUMP_MAX_PX) / 2);
const on = (): void => { flags.ai = true; flags.sim = true; };

/** Ticks of 20 fight windows (the first ARCADE_AI_SUPER_JUMP_WINDOW_TICKS of each period) through one ArcadeTactics: how many fire a leap. */
function scanWindows(): { fired: number; total: number } {
  const ai = new ArcadeTactics(AI_HARD, 0, false);
  let fired = 0;
  let total = 0;
  for (let w = 0; w < 20; w++) {
    for (let i = 0; i < 25; i++) {
      total++;
      const out = ai.apply(view({}, w * 150 + i, fighter(200, 300), fighter(200 + mid, 300)), 0);
      if ((out & (Cmd.dash | Cmd.up | Cmd.down)) === (Cmd.dash | Cmd.up | Cmd.down)) fired++;
    }
  }
  return { fired, total };
}

function call(v = far(mid), cmd = 0, level: ArcadeAiLevel = AI_HARD): number {
  const a = v.arcade;
  if (a === undefined) throw new Error('no arcade view');
  return superJump(level, v, a, cmd);
}

describe('super jump AI (mvc-super-jump-ai-slice, dark)', () => {
  it('is dark by default', () => {
    flags.ai = false;
    expect(ARCADE_AI_SUPER_JUMP_ON).toBe(false);
  });

  it('both flags on: a far foe in leap range gets the dash with up and down held, aimed at the foe', () => {
    on();
    expect(call()).toBe(LEAP);
    expect(call(view({}, 0, fighter(700, 300), fighter(700 - mid, 300)))).toBe(Cmd.dash | Cmd.up | Cmd.down | Cmd.left);
    expect(call(far(mid), Cmd.up | Cmd.right)).toBe(LEAP);
    expect(call(far(mid), 0, AI_NORMAL)).toBe(0);
  });

  it('through the ArcadeTactics layer too', () => {
    on();
    const { fired, total } = scanWindows();
    expect(fired).toBeGreaterThan(0);
    expect(fired).toBeLessThan(total);
  });

  it('not with a shot incoming, a near or too-far foe, off-lane, a dash on cooldown, a busy command or Easy', () => {
    on();
    expect(call(far(mid, { shots: [shotIn(10)] }))).toBe(0);
    expect(call(far(ARCADE_AI_SUPER_JUMP_MIN_PX - 20))).toBe(0);
    expect(call(far(ARCADE_AI_SUPER_JUMP_MAX_PX + 20))).toBe(0);
    expect(call(view({}, 0, fighter(200, 300), fighter(200 + mid, 700)))).toBe(0);
    expect(call(far(mid, { dashIn: 5 }))).toBe(0);
    expect(call(far(mid), Cmd.guard)).toBe(Cmd.guard);
    expect(call(far(mid), Cmd.primary)).toBe(Cmd.primary);
    expect(call(far(mid), 0, AI_EASY)).toBe(0);
  });

  it('global seeded fire chance (super-jump-global-ai-trigger-1223): a dark 20 per mille per qualifying tick, one draw, only past the other gates', () => {
    on();
    expect(ARCADE_AI_SUPER_JUMP_CHANCE_PM).toBe(20);
    const v = far(mid);
    const a = v.arcade;
    if (a === undefined) throw new Error('no arcade view');
    const draws: number[] = [];
    const roll = (r: number) => (n: number): number => { draws.push(n); return r; };
    expect(superJump(AI_HARD, v, a, 0, roll(19))).toBe(LEAP);
    expect(superJump(AI_HARD, v, a, 0, roll(20))).toBe(0);
    expect(draws).toEqual([1000, 1000]);
    // gated out before the draw: a near foe and a busy command never consume the stream
    draws.length = 0;
    const near = far(ARCADE_AI_SUPER_JUMP_MIN_PX - 20);
    if (near.arcade === undefined) throw new Error('no arcade view');
    expect(superJump(AI_HARD, near, near.arcade, 0, roll(0))).toBe(0);
    expect(superJump(AI_HARD, v, a, Cmd.guard, roll(0))).toBe(Cmd.guard);
    expect(draws).toEqual([]);
  });

  it('either flag off: no change', () => {
    flags.ai = false; flags.sim = true;
    expect(call()).toBe(0);
    flags.ai = true; flags.sim = false;
    expect(call()).toBe(0);
    flags.ai = false; flags.sim = false;
    expect(new ArcadeTactics(AI_HARD, 0, false).apply(far(mid), 0) & (Cmd.up | Cmd.down)).toBe(0);
  });
});
