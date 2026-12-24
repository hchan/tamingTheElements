import { describe, expect, it } from 'vitest';
import { TRAP_BOX_PX, TRAP_TRIGGER_PX, TrapKind } from '@core/index';
import { SWARM_MOTES, SWARM_RX, SWARM_RY, TAG_PIPS, moteAt, moteCount, paintMoteSwarm, paintSwarmTag, tagLit } from './mote-swarm-paint';
import { paintTrap } from './trap-paint';
import { trapPhase, type TrapPhase } from './trap-fx';
import { recordGfx, type GfxCall } from './record-gfx-testkit';

const COL = 0xb9a8d8;
const draw = (phase: TrapPhase, x = 100, y = 200, kind: number = TrapKind.minion, owner = 'wispera'): { ret: boolean; under: GfxCall[]; glow: GfxCall[] } => {
  const u = recordGfx();
  const g = recordGfx();
  const ret = paintTrap(u.gfx, g.gfx, kind, x, y, phase, 1, COL, undefined, owner);
  return { ret, under: u.calls, glow: g.calls };
};
const at = (tick: number, reduced = false): TrapPhase => trapPhase(0, 120, tick, reduced);
const heads = (calls: GfxCall[]): [number, number][] => calls.filter((c) => c.fn === 'fillCircle').map((c) => [c.args[0] as number, c.args[1] as number]);

describe('Mote Swarm cloud', () => {
  it('draws a cloud of motes, with no rune ring or ground decal', () => {
    const r = draw(at(10));
    expect(r.ret).toBe(true);
    expect(r.under.filter((c) => c.fn === 'fillCircle').length).toBeGreaterThan(0);
    for (const calls of [r.under, r.glow]) {
      expect(calls.some((c) => c.fn === 'strokePoints' || c.fn === 'fillEllipse' || c.fn === 'strokeEllipse')).toBe(false);
    }
  });

  it('draws ragged darts, not round beads: no pale disc and no stick tail', () => {
    const r = draw(at(10));
    let colour = -1;
    for (const c of [...r.under, ...r.glow]) {
      if (c.fn === 'fillStyle') colour = c.args[0] as number;
      if (c.fn === 'fillCircle' && colour !== 0x0a0604) expect(c.args[2] as number).toBeLessThanOrEqual(2);
      if (c.fn === 'lineStyle') expect(c.args[0] as number).toBeLessThanOrEqual(2);
    }
    const motes = r.under.filter((c) => c.fn === 'fillCircle').length;
    expect(r.under.filter((c) => c.fn === 'fillPath').length).toBe(motes * 4); // dark rim and body, two halves each
  });

  it('never shows a mote where the swarm cannot touch: the cloud stays inside the touch reach', () => {
    const reach = TRAP_BOX_PX / 2 + TRAP_TRIGGER_PX;
    for (let tick = 0; tick < 600; tick += 3) {
      for (const [x, y] of heads(draw(at(tick)).under)) {
        expect(Math.abs(x - 100 - TRAP_BOX_PX / 2)).toBeLessThanOrEqual(reach);
        expect(Math.abs(y - 200 - TRAP_BOX_PX / 2)).toBeLessThanOrEqual(reach);
      }
    }
  });

  it('splits the cloud by orbit depth: every mote is drawn once, behind or in front', () => {
    const near = recordGfx();
    paintMoteSwarm(near.gfx, near.gfx, 128, 228, at(10), 1, COL, true);
    const back = draw(at(10));
    const behind = back.under.filter((c) => c.fn === 'fillCircle').length; // one haze per mote
    const inFront = near.calls.filter((c) => c.fn === 'fillCircle').length / 2; // one graphics takes both layers: haze and pinprick
    expect(behind).toBeGreaterThan(0);
    expect(inFront).toBeGreaterThan(0);
    expect(behind + inFront).toBe(SWARM_MOTES);
  });

  it('is a pure function of the tick and the spot, and drifts as the tick moves', () => {
    expect(draw(at(10))).toEqual(draw(at(10)));
    expect(heads(draw(at(11)).under)).not.toEqual(heads(draw(at(10)).under));
  });

  it('follows the spot: the same pose moved by the same amount', () => {
    const a = heads(draw(at(10), 100, 200).under);
    const b = heads(draw(at(10), 400, 260).under);
    b.forEach(([x, y], i) => {
      expect(x).toBeCloseTo((a[i]?.[0] ?? 0) + 300);
      expect(y).toBeCloseTo((a[i]?.[1] ?? 0) + 60);
    });
  });

  it('stays a loose cloud round the centre of the box', () => {
    for (let tick = 0; tick < 400; tick += 7) {
      for (const [x, y] of heads(draw(at(tick)).under)) {
        expect(Math.abs(x - 100 - TRAP_BOX_PX / 2)).toBeLessThanOrEqual(SWARM_RX * 1.2);
        expect(Math.abs(y - 200 - TRAP_BOX_PX / 2)).toBeLessThanOrEqual(SWARM_RY * 1.2);
      }
    }
  });

  it('is a still pose with reduced motion', () => {
    expect(draw(at(10, true))).toEqual(draw(at(137, true)));
  });

  it('gathers while arming and thins as its life runs out', () => {
    const wide = moteAt(3, 1, 1.7);
    const near = moteAt(3, 1, 1);
    expect(Math.hypot(wide.x, wide.y)).toBeGreaterThan(Math.hypot(near.x, near.y));
    expect(moteCount(0)).toBe(SWARM_MOTES);
    expect(moteCount(1)).toBeLessThan(SWARM_MOTES / 2);
    const shown = (phase: TrapPhase): number => {
      const g = recordGfx();
      for (const front of [false, true]) paintMoteSwarm(g.gfx, g.gfx, 100, 100, phase, 1, COL, front);
      return g.calls.filter((c) => c.fn === 'fillCircle').length;
    };
    expect(shown(trapPhase(0, 4, 10, false))).toBeLessThan(shown(at(10)));
  });

  it('leaves the other traps as they were, whoever owns them', () => {
    for (const k of [TrapKind.fireBomb, TrapKind.puddle, TrapKind.spike, TrapKind.gust, TrapKind.moth]) {
      expect(draw(at(10), 100, 200, k, 'wispera')).toEqual(draw(at(10), 100, 200, k, ''));
    }
  });
});

describe('swarm tag', () => {
  const tag = (foe: boolean, frac: number): GfxCall[] => {
    const g = recordGfx();
    paintSwarmTag(g.gfx, 200, 100, foe, frac, COL, 1);
    return g.calls;
  };
  const spent = (calls: GfxCall[]): number => calls.filter((c) => c.fn === 'fillStyle' && c.args[0] === 0x6a6458).length;

  it('shows the life left as lit pips, spent ones as holes', () => {
    expect(tagLit(1)).toBe(TAG_PIPS);
    expect(tagLit(0.5)).toBe(3);
    expect(tagLit(0)).toBe(1);
    expect(spent(tag(false, 1))).toBe(0);
    expect(spent(tag(false, 0.2))).toBe(TAG_PIPS - 1);
    expect(spent(tag(true, 0.2))).toBe(TAG_PIPS - 1);
  });

  it('tells the side by shape, not colour: round pips on a rail against barbed diamonds', () => {
    const own = tag(false, 1).map((c) => c.fn);
    const foe = tag(true, 1).map((c) => c.fn);
    expect(own).toContain('fillCircle');
    expect(own).not.toContain('fillTriangle');
    expect(foe).toContain('fillTriangle');
    expect(foe).not.toContain('fillCircle');
  });
});
