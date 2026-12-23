import { describe, expect, it } from 'vitest';
import { Cmd } from '../../sim/commands';
import { TrapKind } from '../../data/arcade';
import { GNARL_OWNER, GNARL_REACH_PX, TRAP_BOX_PX } from '../../data/arcade-traps';
import { ARCADE_AI_GNARL_HOME_PX, ARCADE_AI_GNARL_ON, gnarlKiteDir } from './arcade-gnarl';

const box = (cx: number, cy: number) => ({ x: cx - 20, y: cy - 20, w: 40, h: 40 });
// Sapling centred at (500, 300).
const sap = { kind: TrapKind.spike, x: 500 - TRAP_BOX_PX / 2, y: 300 - TRAP_BOX_PX / 2, own: true, armIn: 0, left: 100 };
const far = box(900, 300);
const kite = (self = box(700, 300), opp = far, traps = [sap], hero: string = GNARL_OWNER) => gnarlKiteDir(hero, self, opp, traps, true, true);

describe('gnarlKiteDir', () => {
  it('is live by default (go-live at SIM_VERSION 175)', () => {
    expect(ARCADE_AI_GNARL_ON).toBe(true);
    expect(gnarlKiteDir(GNARL_OWNER, box(700, 300), far, [sap])).toBe(gnarlKiteDir(GNARL_OWNER, box(700, 300), far, [sap], true, true));
  });
  it('is 0 with either flag off', () => {
    expect(gnarlKiteDir(GNARL_OWNER, box(700, 300), far, [sap], false, true)).toBe(0);
    expect(gnarlKiteDir(GNARL_OWNER, box(700, 300), far, [sap], true, false)).toBe(0);
  });
  it('is 0 for another hero, no own trap, a foe trap or a sapling still arming', () => {
    expect(kite(undefined, undefined, undefined, 'fiara')).toBe(0);
    expect(kite(undefined, undefined, [])).toBe(0);
    expect(kite(undefined, undefined, [{ ...sap, own: false }])).toBe(0);
    expect(kite(undefined, undefined, [{ ...sap, armIn: 12 }])).toBe(0);
  });
  it('is 0 when the foe is already in reach or Treenoc is at home', () => {
    expect(kite(undefined, box(500 + GNARL_REACH_PX / 2 - 5, 300))).toBe(0);
    expect(kite(box(500 + ARCADE_AI_GNARL_HOME_PX - 5, 300))).toBe(0);
  });
  it('steps toward the sapling on each axis that is past the home radius', () => {
    expect(kite(box(700, 300))).toBe(Cmd.left);
    expect(kite(box(300, 300))).toBe(Cmd.right);
    expect(kite(box(500, 600), box(500, 900))).toBe(Cmd.up);
    expect(kite(box(500, 100), box(500, 900))).toBe(Cmd.down);
    expect(kite(box(700, 100), far)).toBe(Cmd.left | Cmd.down);
  });
});
