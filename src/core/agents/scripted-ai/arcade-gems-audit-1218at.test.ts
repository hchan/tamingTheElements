import { describe, expect, it } from 'vitest';
import { RoundPhase } from '../../data/arcade';
import { Cmd } from '../../sim/commands';
import { EntityFlag } from '../../sim/state';
import type { ArcadeView, ObservationView } from '../agent';
import { AI_EASY, AI_NORMAL } from './arcade-ai';
import { GEM_AI_ARRIVE_PX, GEM_AI_THREAT_PX, gemBehindFoe, gemThreat, gemWalk } from './arcade-gems';
import { FREE, fighter, view } from './arcade-test-kit';

const me = fighter(200, 300); // centre (240, 340)
const far = fighter(1200, 300);
const arc = (v: ObservationView): ArcadeView => v.arcade ?? FREE;
const walk = (a: Partial<ArcadeView>, cmd: number, self = me, opp = far, lvl: 0 | 1 | 2 = AI_NORMAL): number => {
  const v = view(a, 0, self, opp);
  return gemWalk(lvl, v, arc(v), cmd);
};

describe('gems audit 1218at', () => {
  it('pins constants and the arrive box edge (12 px stops, 13 px steps) on both axes', () => {
    expect([GEM_AI_THREAT_PX, GEM_AI_ARRIVE_PX]).toEqual([260, 12]);
    expect(walk({ gems: [{ x: 252, y: 340 }] }, Cmd.left)).toBe(Cmd.left);
    expect(walk({ gems: [{ x: 253, y: 340 }] }, 0)).toBe(Cmd.right);
    expect(walk({ gems: [{ x: 228, y: 340 }] }, Cmd.right)).toBe(Cmd.right);
    expect(walk({ gems: [{ x: 227, y: 340 }] }, 0)).toBe(Cmd.left);
    expect(walk({ gems: [{ x: 240, y: 352 }] }, 0)).toBe(0);
    expect(walk({ gems: [{ x: 240, y: 353 }] }, 0)).toBe(Cmd.down);
    expect(walk({ gems: [{ x: 240, y: 328 }] }, 0)).toBe(0);
    expect(walk({ gems: [{ x: 240, y: 327 }] }, 0)).toBe(Cmd.up);
    expect(walk({ gems: [{ x: 300, y: 400 }] }, 0)).toBe(Cmd.right | Cmd.down);
    // existing movement bits are replaced, other bits kept
    expect(walk({ gems: [{ x: 300, y: 340 }] }, Cmd.left | Cmd.up | Cmd.primary)).toBe(Cmd.right | Cmd.primary);
  });

  it('threat radius is inclusive at 260 px per axis; stun, root, shots and hazard rules', () => {
    const gem = { gems: [{ x: 340, y: 340 }] };
    const at = (dx: number, dy = 0) => fighter(240 + dx - 40, 300 + dy);
    expect(walk(gem, 0, me, at(260))).toBe(0);
    expect(walk(gem, 0, me, at(261))).toBe(Cmd.right);
    expect(walk(gem, 0, me, at(260, 261))).toBe(Cmd.right);
    expect(walk(gem, 0, me, at(260, 260))).toBe(0);
    expect(walk(gem, 0, me, at(-260))).toBe(0);
    expect(walk({ ...gem, oppStun: 5 }, 0, me, at(100))).toBe(Cmd.right);
    expect(walk({ ...gem, oppRooted: 5 }, 0, me, at(100))).toBe(Cmd.right);
    const v = view({ oppStun: 5 }, 0, me, at(100));
    expect(gemThreat(me, at(100), arc(v))).toBe(false);
    expect(gemThreat(me, at(100), { ...arc(v), oppStun: 0 })).toBe(true);
    const shot = (x: number) => ({ x, y: 330, w: 20, h: 20, vx: 0, vy: 0 });
    expect(gemThreat(me, far, { ...FREE, shots: [shot(490)] })).toBe(true); // centre 500 = 260 away
    expect(gemThreat(me, far, { ...FREE, shots: [shot(491)] })).toBe(false);
    expect(gemThreat(me, far, { ...FREE, shots: [shot(-30)] })).toBe(true); // centre -20 = 260 away
    expect(gemThreat(me, far, { ...FREE, shots: [shot(-31)] })).toBe(false);
    expect(gemThreat(me, far, { ...FREE, hazard: { kind: 1, x: 0, y: 0, w: 1, h: 1, dir: 0, strikeIn: 5 } })).toBe(true);
    expect(gemThreat(me, far, FREE)).toBe(false);
  });

  it('gemBehindFoe needs the foe strictly between; zero offsets are never behind', () => {
    const foe = fighter(460, 300); // centre 500
    expect(gemBehindFoe(me, foe, { x: 600, y: 340 })).toBe(true);
    expect(gemBehindFoe(me, foe, { x: 400, y: 340 })).toBe(false);
    expect(gemBehindFoe(me, foe, { x: 500, y: 340 })).toBe(false);
    expect(gemBehindFoe(me, fighter(200, 300), { x: 600, y: 340 })).toBe(false);
    expect(gemBehindFoe(me, fighter(0, 300), { x: -100, y: 340 })).toBe(true);
    expect(gemBehindFoe(me, fighter(0, 300), { x: 100, y: 340 })).toBe(false);
  });

  it('picks the nearest non-hidden gem by Manhattan distance and honours every gate', () => {
    const f = fighter(700, 300);
    expect(walk({ gems: [{ x: 240, y: 500 }, { x: 340, y: 340 }, { x: 900, y: 340 }] }, 0, me, fighter(1100, 300))).toBe(Cmd.right);
    expect(walk({ gems: [{ x: 240, y: 500 }, { x: 340, y: 340 }] }, 0)).toBe(Cmd.right);
    expect(walk({ gems: [{ x: 340, y: 340 }, { x: 240, y: 500 }] }, 0)).toBe(Cmd.right);
    expect(walk({ gems: [{ x: 1000, y: 340 }] }, Cmd.left, me, f)).toBe(Cmd.left);
    const g = { gems: [{ x: 340, y: 340 }] };
    expect(walk(g, 0, me, far, AI_EASY)).toBe(0);
    expect(walk({ ...g, phase: RoundPhase.fight + 1 }, 0)).toBe(0);
    expect(walk({ ...g, selfStun: 1 }, 0)).toBe(0);
    expect(walk({ ...g, superActive: true }, 0)).toBe(0);
    expect(walk({ ...g, selfRooted: 1 }, 0)).toBe(0);
    expect(walk(g, 0, { ...me, flags: EntityFlag.frozen }, far)).toBe(0);
    for (const c of [Cmd.dash, Cmd.guard, Cmd.super, Cmd.charge, Cmd.trap, Cmd.run]) expect(walk(g, c, me, far)).toBe(c);
    expect(walk(g, 0)).toBe(Cmd.right);
  });
});
