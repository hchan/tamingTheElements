import { describe, expect, it } from 'vitest';
import { Cmd } from '../../sim/commands';
import { ArcadeTactics } from './arcade';
import { ARCADE_AI_DODGE_AT, DODGE, ZONER } from './arcade-ai';
import { AI_HARD, ARCADE_AI_HARD_NO_SIDESTEP_ON } from './arcade-ai-knobs';
import { shotIn, view } from './arcade-test-kit';

const cmd = Cmd.primary | Cmd.left;
/** A Hard AI committed to a dodge, handed a shot at the dodge tick. */
const dodge = (flag: boolean | undefined): number => {
  const t = new ArcadeTactics(AI_HARD, ZONER, false, ['none', 'none'], false, false, flag);
  t.load({ mem: [-1, 0, 0, 0, DODGE, ARCADE_AI_DODGE_AT, ZONER], rng: null });
  return t.apply(view({ shots: [{ ...shotIn(ARCADE_AI_DODGE_AT), y: 320 }] }, 10), cmd);
};

describe('Hard AI no sidestep (hard-ai-no-sidestep-dark)', () => {
  it('the flag is dark by default', () => {
    expect(ARCADE_AI_HARD_NO_SIDESTEP_ON).toBe(false);
  });

  it('flag off: the dodge side-steps vertically, as before', () => {
    const side = dodge(false);
    expect(side & Cmd.dash).toBe(Cmd.dash);
    expect(side & (Cmd.up | Cmd.down)).not.toBe(0);
    expect(side & Cmd.right).toBe(0);
    expect(dodge(undefined)).toBe(side);
  });

  it('flag on: the dodge dashes toward the foe instead', () => {
    const toward = dodge(true);
    expect(toward & Cmd.dash).toBe(Cmd.dash);
    expect(toward & (Cmd.up | Cmd.down)).toBe(0);
    expect(toward & Cmd.right).toBe(Cmd.right);
  });
});
