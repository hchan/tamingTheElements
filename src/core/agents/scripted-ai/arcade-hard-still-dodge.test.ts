import { describe, expect, it } from 'vitest';
import { Cmd } from '../../sim/commands';
import { ArcadeTactics } from './arcade';
import { ARCADE_AI_DODGE_AT, DODGE, ZONER } from './arcade-ai';
import { AI_HARD, ARCADE_AI_HARD_NO_STILL_DODGE_ON } from './arcade-ai-knobs';
import { shotIn, view } from './arcade-test-kit';

const cmd = Cmd.primary | Cmd.left;
/** A Hard AI committed to a dodge at its dodge tick; `still` makes the shot a stationary one (a cast not yet in flight). */
const dodge = (flag: boolean | undefined, still: boolean): number => {
  const t = new ArcadeTactics(AI_HARD, ZONER, false, ['none', 'none'], false, false, false, flag);
  t.load({ mem: [-1, 0, 0, 0, DODGE, ARCADE_AI_DODGE_AT, ZONER], rng: null });
  const shot = still ? { x: 210, y: 320, w: 20, h: 20, vx: 0, vy: 0 } : { ...shotIn(ARCADE_AI_DODGE_AT), y: 320 };
  return t.apply(view({ shots: [shot] }, 10), cmd);
};

describe('Hard AI no still dodge (hard-ai-dash-avoid-flag)', () => {
  it('the flag is dark by default', () => {
    expect(ARCADE_AI_HARD_NO_STILL_DODGE_ON).toBe(false);
  });

  it('flag off: a still shot still draws the dodge dash', () => {
    expect(dodge(false, true) & Cmd.dash).toBe(Cmd.dash);
    expect(dodge(undefined, true)).toBe(dodge(false, true));
  });

  it('flag on: a still shot draws no dash', () => {
    expect(dodge(true, true) & Cmd.dash).toBe(0);
  });

  it('flag on: a shot in flight still draws the dash', () => {
    expect(dodge(true, false) & Cmd.dash).toBe(Cmd.dash);
  });
});
