import { describe, expect, it } from 'vitest';
import { Cmd } from '../../sim/commands';
import { EntityFlag } from '../../sim/state';
import { ArcadeTactics } from './arcade';
import { ARCADE_AI_TRANSLUCENT_BLIND_ON, AI_NORMAL } from './arcade-ai-knobs';
import { ZONER } from './arcade-ai';
import { fighter, view } from './arcade-test-kit';

const ATTACK = Cmd.primary | Cmd.secondary;
const GHOST = 1 | EntityFlag.translucent;

/** The AI's command for a foe 700 px (Snag: 380 px) away on its row, with a base attack held (and, for `snag`, slot 0 a ready Snag). */
const act = (blind: boolean | undefined, foeFlags: number, snag = false): number =>
  new ArcadeTactics(AI_NORMAL, ZONER, false, ['none', 'none'], false, blind).apply(
    view(snag ? { snagSlot: 0 } : {}, 0, fighter(200, 300), fighter(snag ? 380 : 700, 300, foeFlags)),
    snag ? 0 : Cmd.primary | Cmd.right,
  );

describe('Arcade AI and a translucent foe (wraith-ai-blind-dark)', () => {
  it('the flag is dark by default', () => {
    expect(ARCADE_AI_TRANSLUCENT_BLIND_ON).toBe(false);
  });

  it('flag off: attacks a translucent foe exactly as an opaque one', () => {
    expect(act(false, GHOST) & ATTACK).not.toBe(0);
    expect(act(undefined, GHOST)).toBe(act(false, GHOST));
    expect(act(false, GHOST, true)).toBe(act(false, 1, true));
  });

  it('flag on: no aimed attack or Snag throw at a translucent foe, normal at an opaque one', () => {
    expect(act(true, GHOST) & ATTACK).toBe(0);
    expect(act(false, GHOST, true) & ATTACK).not.toBe(0);
    expect(act(true, GHOST, true) & ATTACK).toBe(0);
    expect(act(true, 1)).toBe(act(false, 1));
    expect(act(true, 1, true)).toBe(act(false, 1, true));
    expect(act(false, 1) & ATTACK).not.toBe(0);
  });
});
