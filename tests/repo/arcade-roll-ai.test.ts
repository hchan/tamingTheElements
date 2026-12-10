import { describe, expect, it, vi } from 'vitest';
import { Cmd } from '../../src/core/sim/commands';
import { AI_EASY, AI_NORMAL, ARCADE_AI_ROLL_ON, type ArcadeAiLevel } from '../../src/core/agents/scripted-ai/arcade-ai-knobs';
import { ArcadeTactics } from '../../src/core/agents/scripted-ai/arcade';
import { fighter, shotIn, view } from '../../src/core/agents/scripted-ai/arcade-test-kit';
import { roll } from '../../src/core/agents/scripted-ai/arcade-roll';

const flags = vi.hoisted(() => ({ ai: false, sim: false }));
vi.mock('../../src/core/agents/scripted-ai/arcade-ai-knobs', async (orig) => {
  const m = await orig<typeof import('../../src/core/agents/scripted-ai/arcade-ai-knobs')>();
  return new Proxy(m, { get: (t, k) => (k === 'ARCADE_AI_ROLL_ON' ? flags.ai : (Reflect.get(t, k) as unknown)) });
});
vi.mock('../../src/core/data/arcade', async (orig) => {
  const m = await orig<typeof import('../../src/core/data/arcade')>();
  return new Proxy(m, { get: (t, k) => (k === 'ROLL_ENABLED' ? flags.sim : (Reflect.get(t, k) as unknown)) });
});

const ROLL = Cmd.dash | Cmd.right;
/** Foe `gap` px (centre to centre along x) to the right of the default hero (80 px boxes). */
const near = (gap: number, arcade = {}) => view(arcade, 0, fighter(200, 300), fighter(200 + gap, 300));
const on = (): void => { flags.ai = true; flags.sim = true; };

function call(v = near(120), cmd = 0, level: ArcadeAiLevel = AI_NORMAL): number {
  const a = v.arcade;
  if (a === undefined) throw new Error('no arcade view');
  return roll(level, v, a, cmd);
}

describe('roll AI (roll-ai-dark, dark)', () => {
  it('is dark by default', () => {
    flags.ai = false;
    expect(ARCADE_AI_ROLL_ON).toBe(false);
  });

  it('both flags on: a close foe gets a dash toward it', () => {
    on();
    expect(call()).toBe(ROLL);
    expect(call(view({}, 0, fighter(700, 300), fighter(580, 300)))).toBe(Cmd.dash | Cmd.left);
    expect(call(near(120), Cmd.up | Cmd.left)).toBe(ROLL);
    expect((new ArcadeTactics(AI_NORMAL, 0, false).apply(near(120), 0)) & Cmd.dash).toBe(Cmd.dash);
  });

  it('not with a far foe, a shot incoming, a dash on cooldown, a busy command or Easy', () => {
    on();
    expect(call(near(400))).toBe(0);
    expect(call(near(120, { shots: [shotIn(10)] }))).toBe(0);
    expect(call(near(120, { dashIn: 5 }))).toBe(0);
    expect(call(near(120), Cmd.guard)).toBe(Cmd.guard);
    expect(call(near(120), 0, AI_EASY)).toBe(0);
  });

  it('either flag off: command unchanged', () => {
    flags.ai = false; flags.sim = true;
    expect(call()).toBe(0);
    flags.ai = true; flags.sim = false;
    expect(call()).toBe(0);
    flags.ai = false; flags.sim = false;
    expect(new ArcadeTactics(AI_NORMAL, 0, false).apply(near(120), 0) & Cmd.dash).toBe(0);
  });
});
