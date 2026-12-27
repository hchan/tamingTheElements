import { describe, expect, it } from 'vitest';
import { TrapKind } from '../../data/arcade-traps';
import { Cmd } from '../../sim/commands';
import type { TrapView } from '../agent';
import { ARCADE_AI_STRIKE_MINION_ON } from './arcade-ai-knobs';
import { ARCADE_AI_MELEE_PX } from './arcade-ai';
import { minionStrike } from './arcade-minion-strike';
import { fighter, view } from './arcade-test-kit';

// self is fighter(200, 300), 80x80: centre (240, 340). A trap's x,y is its top-left (56 px box), centre +28.
const minion = (x: number, y: number, own = false, armed = true): TrapView =>
  ({ kind: TrapKind.minion, x, y, own, armIn: 0, left: 100, ...(armed && { minionHp: 40 }) });
const run = (traps: TrapView[], cmd: number, ai = true, sim = true, extra = {}) => {
  const v = view({ traps, ...extra }, 0, fighter(200, 300));
  if (v.arcade === undefined) throw new Error('no arcade view');
  return minionStrike(v, v.arcade, cmd, ai, sim);
};

describe('minionStrike', () => {
  it('ships on (SIM_VERSION 184)', () => {
    expect(ARCADE_AI_STRIKE_MINION_ON).toBe(true);
    expect(run([minion(300, 312)], 0, ARCADE_AI_STRIKE_MINION_ON)).toBe(Cmd.right | Cmd.primary);
  });

  it('faces and attacks a foe minion in reach', () => {
    expect(run([minion(300, 312)], 0)).toBe(Cmd.right | Cmd.primary);
    expect(run([minion(100, 312)], Cmd.right)).toBe(Cmd.left | Cmd.primary);
    expect(run([minion(212, 400)], 0)).toBe(Cmd.down | Cmd.primary);
  });

  it('does nothing when flag off, own, out of reach, unarmed, attacking already or stunned', () => {
    expect(run([minion(300, 312)], 0, false)).toBe(0);
    expect(run([minion(300, 312)], 0, true, false)).toBe(0);
    expect(run([minion(300, 312, true)], 0)).toBe(0);
    expect(run([minion(240 + ARCADE_AI_MELEE_PX, 312)], 0)).toBe(0);
    expect(run([minion(300, 312, false, false)], 0)).toBe(0);
    expect(run([minion(300, 312)], Cmd.secondary)).toBe(Cmd.secondary);
    expect(run([minion(300, 312)], 0, true, true, { selfStun: 5 })).toBe(0);
    expect(run([minion(300, 312)], 0, true, true, { phase: 0 })).toBe(0);
  });

  it('picks the nearest minion', () => {
    expect(run([minion(500, 312), minion(100, 312)], 0)).toBe(Cmd.left | Cmd.primary);
  });
});
