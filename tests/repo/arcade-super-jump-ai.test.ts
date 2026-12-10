import { describe, expect, it, vi } from 'vitest';
import { Cmd } from '../../src/core/sim/commands';
import { type ArcadeAiLevel, AI_EASY, AI_HARD, AI_NORMAL, ARCADE_AI_SUPER_JUMP_MAX_PX, ARCADE_AI_SUPER_JUMP_MIN_PX, ARCADE_AI_SUPER_JUMP_ON } from '../../src/core/agents/scripted-ai/arcade-ai-knobs';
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

function call(v = far(mid), cmd = 0, level: ArcadeAiLevel = AI_NORMAL): number {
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
    expect(call(far(mid), 0, AI_HARD)).toBe(LEAP);
  });

  it('through the ArcadeTactics layer too', () => {
    on();
    const out = new ArcadeTactics(AI_NORMAL, 0, false).apply(far(mid), 0);
    expect(out & (Cmd.dash | Cmd.up | Cmd.down)).toBe(Cmd.dash | Cmd.up | Cmd.down);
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

  it('either flag off: no change', () => {
    flags.ai = false; flags.sim = true;
    expect(call()).toBe(0);
    flags.ai = true; flags.sim = false;
    expect(call()).toBe(0);
    flags.ai = false; flags.sim = false;
    expect(new ArcadeTactics(AI_NORMAL, 0, false).apply(far(mid), 0) & (Cmd.up | Cmd.down)).toBe(0);
  });
});
