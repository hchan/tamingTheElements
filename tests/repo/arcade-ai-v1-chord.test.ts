import { describe, expect, it } from 'vitest';
import type { ArcadeView, FighterView } from '../../src/core/agents/agent';
import { SUPER_CHORD_TICKS, SUPER_COST } from '../../src/core/data/arcade';
import { Cmd } from '../../src/core/sim/commands';
import { avoidChord, superFacing } from '../../tools/sim/arcade-ai-v1/arcade';

const view = (o: Partial<ArcadeView>): ArcadeView =>
  ({ meter: SUPER_COST, superActive: false, prevCmd: 0, primaryAge: -1, secondaryAge: -1, ...o }) as ArcadeView;
const box = (x: number, y: number): FighterView => ({ x, y, w: 40, h: 40 }) as FighterView;

describe('arcade-ai-v1 avoidChord and superFacing', () => {
  it('avoidChord leaves the command alone without a full bar or during a super', () => {
    const both = Cmd.primary | Cmd.secondary;
    expect(avoidChord(view({ meter: SUPER_COST - 1 }), both)).toBe(both);
    expect(avoidChord(view({ superActive: true }), both)).toBe(both);
  });

  it('avoidChord drops the secondary press when both rise together', () => {
    expect(avoidChord(view({}), Cmd.primary | Cmd.secondary)).toBe(Cmd.primary);
  });

  it('avoidChord drops a press that completes a chord with a recent other press', () => {
    expect(avoidChord(view({ primaryAge: SUPER_CHORD_TICKS }), Cmd.secondary)).toBe(0);
    expect(avoidChord(view({ secondaryAge: 1 }), Cmd.primary)).toBe(0);
    expect(avoidChord(view({ primaryAge: SUPER_CHORD_TICKS + 1 }), Cmd.secondary)).toBe(Cmd.secondary);
  });

  it('avoidChord keeps a held (not newly pressed) button', () => {
    expect(avoidChord(view({ prevCmd: Cmd.secondary, primaryAge: 1 }), Cmd.secondary)).toBe(Cmd.secondary);
  });

  it('superFacing returns a facing bit or 0 for the default burst super', () => {
    const f = superFacing(box(0, 0), box(10, 10));
    expect([0, Cmd.left, Cmd.right, Cmd.up, Cmd.down]).toContain(f);
    expect(superFacing(box(0, 0), box(5000, 5000))).toBe(0);
  });
});
