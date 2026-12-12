import { describe, expect, it } from 'vitest';
import { BLOAT_SLIME_ENABLED, EMBER_FLUTTER_ENABLED, FLUTTER_OWNER, GRAVE_TUSKS_ENABLED, SLIME_OWNER, TRAP_BOX_PX, TUSK_OWNER, TrapKind } from '@core/index';
import type Phaser from 'phaser';
import { paintStoneHuskTrap } from './stone-husk-paint';
import { paintGraveTusksTrap } from './grave-tusks-paint';
import { paintBloatSlimeTrap } from './bloat-slime-paint';
import { paintGnarlrootTrap } from './gnarlroot-paint';
import { GNARLROOT_VIEW_ENABLED, GNARL_VIEW_OWNER, HUSK_OWNER, SPIKE_RING_SEGMENTS as N, STONE_HUSK_VIEW_ENABLED, MOTH_SCALE, TRAP_DECAL_R, mothWingLobes, TRAP_PAINTERS, paintTrap } from './trap-paint';
import type { TrapPhase } from './trap-fx';
import { MOTH_FILL_ALPHA, MOTH_RIM_ALPHA, MOTH_VEIN_COLOR, MOTH_WING_INNER, MOTH_WING_MID, MOTH_WING_OUTER } from './moth-wing';
import { recordGfx, type GfxCall } from './record-gfx-testkit';

type Call = GfxCall;
type Gfx = Phaser.GameObjects.Graphics;

interface Run {
  ret: boolean;
  under: Call[];
  glow: Call[];
}

function run(kind: number, phase: TrapPhase, alpha = 1, base = 0xc04020, x = 100, y = 200): Run {
  const u = recordGfx();
  const w = recordGfx();
  const ret = paintTrap(u.gfx, w.gfx, kind, x, y, phase, alpha, base);
  return { ret, under: u.calls, glow: w.calls };
}

const armed: TrapPhase = { arm: 1, t: 0.4, urgency: 0 };
const kinds = [TrapKind.fireBomb, TrapKind.puddle, TrapKind.spike, TrapKind.gust, TrapKind.moth];
const count = (calls: Call[], fn: string, first?: number): number => calls.filter((c) => c.fn === fn && (first === undefined || c.args[0] === first)).length;
const alphas = (calls: Call[]): number[] => calls.filter((c) => c.fn === 'fillStyle' || c.fn === 'lineStyle').map((c) => c.args[c.fn === 'fillStyle' ? 1 : 2] as number);
const colours = (calls: Call[]): number[] => calls.filter((c) => c.fn === 'fillStyle' || c.fn === 'lineStyle').map((c) => c.args[c.fn === 'fillStyle' ? 0 : 1] as number);
type Pt = { x: number; y: number };
const polys = (calls: Call[]): Pt[][] => calls.filter((c) => c.fn === 'fillPoints').map((c) => c.args[0] as Pt[]);
const ringAlpha = (p: TrapPhase): number => run(TrapKind.spike, p).glow.find((c) => c.fn === 'lineStyle' && c.args[0] === 2.2)?.args[2] as number;

describe('paintTrap dispatch', () => {
  it('has a painter for each real kind and none for kind 0', () => {
    expect(TRAP_PAINTERS).toHaveLength(6);
    expect(TRAP_PAINTERS[TrapKind.none]).toBeUndefined();
    for (const k of kinds) expect(TRAP_PAINTERS[k]).toBeTypeOf('function');
  });

  it('draws and returns true for every real kind', () => {
    for (const k of kinds) {
      const r = run(k, armed);
      expect(r.ret).toBe(true);
      expect(r.under.length).toBeGreaterThan(0);
      expect(r.glow.length).toBeGreaterThan(0);
    }
  });

  it('paints TrapKind.minion (kind 6) as a safe no-op: no throw, false, nothing drawn', () => {
    expect(TrapKind.minion).toBe(6);
    for (const ph of [armed, { arm: 0.5, t: 0, urgency: 0 }]) {
      const r = run(TrapKind.minion, ph);
      expect(r.ret).toBe(false);
      expect(r.under).toHaveLength(0);
      expect(r.glow).toHaveLength(0);
    }
  });

  it('returns false and draws nothing for none and unknown kinds', () => {
    for (const k of [TrapKind.none, 6, -1, 99]) {
      const r = run(k, armed);
      expect(r.ret).toBe(false);
      expect(r.under).toHaveLength(0);
      expect(r.glow).toHaveLength(0);
    }
  });

  it('centres the decal on the top-left plus half the trap box', () => {
    const r = run(TrapKind.spike, armed, 1, 0xc04020, 100, 200);
    const shadow = r.under.find((c) => c.fn === 'fillEllipse');
    expect(shadow?.args[0]).toBe(100 + TRAP_BOX_PX / 2);
    expect(shadow?.args[1]).toBe(200 + TRAP_BOX_PX / 2 + 2);
    expect(shadow?.args[2]).toBeCloseTo(TRAP_DECAL_R * 2.2);
  });

  it('is deterministic for equal inputs', () => {
    for (const k of kinds) expect(run(k, armed)).toEqual(run(k, armed));
  });
});

describe('arming: lit rune segments', () => {
  // The spike glow draws its lit ring segments with a 2.2 px line; dim segments are 2 px under lines at 0.55 alpha.
  const lit = (arm: number): number => count(run(TrapKind.spike, { arm, t: 0, urgency: 0 }).glow, 'lineStyle', 2.2);
  const dim = (arm: number): number => run(TrapKind.spike, { arm, t: 0, urgency: 0 }).under.filter((c) => c.fn === 'lineStyle' && c.args[0] === 2 && c.args[2] === 0.55).length;

  it('lights none at arm 0, floor(arm * N) mid-way and all N when armed', () => {
    expect(lit(0)).toBe(0);
    expect(lit(0.25)).toBe(Math.floor(0.25 * N));
    expect(lit(0.5)).toBe(Math.floor(0.5 * N));
    expect(lit(0.99)).toBe(Math.floor(0.99 * N));
    expect(lit(1)).toBe(N);
  });

  it('keeps the unlit segments dim so lit plus dim is always every segment', () => {
    for (const arm of [0, 0.3, 0.5, 0.99, 1]) expect(lit(arm) + dim(arm)).toBe(N);
    expect(dim(1)).toBe(0);
  });
});

describe('armed vs arming states', () => {
  it('armed ring pulses with t; arming ring does not', () => {
    expect(ringAlpha({ arm: 1, t: 0, urgency: 0 })).not.toBeCloseTo(ringAlpha({ arm: 1, t: 0.4, urgency: 0 }));
    expect(ringAlpha({ arm: 0.5, t: 0, urgency: 0 })).toBeCloseTo(ringAlpha({ arm: 0.5, t: 0.4, urgency: 0 }));
    expect(ringAlpha({ arm: 0.5, t: 0, urgency: 0 })).toBeCloseTo(0.7);
  });

  it('urgency quickens the armed pulse', () => {
    expect(ringAlpha({ arm: 1, t: 0.1, urgency: 0 })).not.toBeCloseTo(ringAlpha({ arm: 1, t: 0.1, urgency: 1 }));
  });

  it('armed ring adds a pulsing glow fill; arming spike adds a steady 44x26 one instead', () => {
    const arming = run(TrapKind.spike, { arm: 0.5, t: 0, urgency: 0 }).glow.filter((c) => c.fn === 'fillEllipse');
    expect(arming).toHaveLength(1);
    expect(arming[0]?.args.slice(2)).toEqual([44, 26]);
    const done = run(TrapKind.spike, armed).glow.filter((c) => c.fn === 'fillEllipse');
    expect(done).toHaveLength(1);
    expect(done[0]?.args[2]).toBeCloseTo(TRAP_DECAL_R * 1.9);
  });

  it('spike tusks stand taller as arm grows', () => {
    const rise = (p: TrapPhase): number => polys(run(TrapKind.spike, p).under).reduce((s, pts) => s + (pts[0]?.y ?? 0) - (pts[2]?.y ?? 0), 0);
    expect(rise({ arm: 1, t: 0, urgency: 0 })).toBeGreaterThan(rise({ arm: 0.2, t: 0, urgency: 0 }));
  });

  it('spike tusks shake only under urgency', () => {
    const xs = (p: TrapPhase): number[] => polys(run(TrapKind.spike, p).under).map((pts) => pts[0]?.x ?? 0);
    expect(xs({ arm: 1, t: 0.1, urgency: 0 })).not.toEqual(xs({ arm: 1, t: 0.1, urgency: 1 }));
    expect(xs({ arm: 1, t: 0.1, urgency: 0 })).toEqual(xs({ arm: 1, t: 0.7, urgency: 0 }));
  });
});

describe('per-kind accents', () => {
  it('fire bomb draws 7 cracks, 3 flame tongues (2 triangles each) and 6 sparks', () => {
    const r = run(TrapKind.fireBomb, armed);
    expect(count(r.glow, 'lineBetween')).toBe(7);
    expect(count(r.glow, 'fillTriangle')).toBe(6);
    expect(count(r.glow, 'fillCircle')).toBe(6);
  });

  it('fire sparks are invisible until the trap starts arming', () => {
    const glow = run(TrapKind.fireBomb, { arm: 0, t: 0.4, urgency: 0 }).glow;
    const i = glow.findIndex((c) => c.fn === 'fillCircle');
    expect(i).toBeGreaterThan(0);
    expect(glow[i - 1]?.fn).toBe('fillStyle');
    expect(glow[i - 1]?.args[1]).toBe(0);
    const lit = run(TrapKind.fireBomb, { arm: 1, t: 0.4, urgency: 0 }).glow;
    expect(lit[lit.findIndex((c) => c.fn === 'fillCircle') - 1]?.args[1]).toBeGreaterThan(0);
  });

  it('puddle draws 3 ripples, 3 bubbles and 8 frost shards', () => {
    const r = run(TrapKind.puddle, armed);
    expect(count(r.glow, 'strokeEllipse')).toBe(3);
    expect(count(r.glow, 'strokeCircle')).toBe(3);
    expect(count(r.under, 'fillTriangle')).toBe(8);
  });

  it('puddle frost shards have no height before arming and the mere grows with arm', () => {
    const h = (arm: number): number =>
      run(TrapKind.puddle, { arm, t: 0, urgency: 0 })
        .under.filter((c) => c.fn === 'fillTriangle')
        .reduce((s, c) => s + (c.args[1] as number) - (c.args[5] as number), 0);
    expect(h(0)).toBe(0);
    expect(h(1)).toBeGreaterThan(0);
    const width = (arm: number): number => {
      const pts = polys(run(TrapKind.puddle, { arm, t: 0, urgency: 0 }).under)[0] ?? [];
      return Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x));
    };
    expect(width(1)).toBeGreaterThan(width(0));
  });

  it('spike draws 8 ground cracks and 18 tusk polygons', () => {
    const r = run(TrapKind.spike, armed);
    expect(count(r.under, 'lineBetween')).toBe(8);
    expect(polys(r.under)).toHaveLength(18);
  });

  it('gust draws 3 spiral arms (halo plus core) on top of the 24 lit ring strokes, and 10 grit flecks', () => {
    const r = run(TrapKind.gust, armed);
    expect(count(r.glow, 'strokePoints') - 24).toBe(6);
    expect(count(r.under, 'fillRect')).toBe(10);
  });
});

describe('colours and alpha', () => {
  it('every kind follows the element colour it is given', () => {
    for (const k of kinds) {
      const a = run(k, armed, 1, 0xc04020);
      const b = run(k, armed, 1, 0x2060c0);
      expect(colours(a.glow)).not.toEqual(colours(b.glow));
      expect(a.glow.length).toBe(b.glow.length);
    }
  });

  it('keeps the tones grim: no pure white in any style call for a pale element tint', () => {
    for (const k of kinds) {
      const r = run(k, armed, 1, 0xf0e0c0);
      for (const c of [...colours(r.under), ...colours(r.glow)]) expect(c).not.toBe(0xffffff);
    }
  });

  it('scales every alpha by the trap alpha', () => {
    for (const k of kinds) {
      const full = run(k, armed, 1);
      const half = run(k, armed, 0.5);
      const none = run(k, armed, 0);
      expect(alphas(none.under).every((a) => a === 0)).toBe(true);
      expect(alphas(none.glow).every((a) => a === 0)).toBe(true);
      alphas(full.under).forEach((a, i) => { expect(alphas(half.under)[i]).toBeCloseTo(a * 0.5); });
      alphas(full.glow).forEach((a, i) => { expect(alphas(half.glow)[i]).toBeCloseTo(a * 0.5); });
    }
  });
});

describe('Ember Moth painter (TrapKind.moth)', () => {
  const moth = TrapKind.moth;
  const wingTip = (t: number): number => {
    const w = run(moth, { arm: 1, t, urgency: 0 }).under.find((c) => c.fn === 'fillPoints');
    return (w?.args[0] as Pt[])[1]?.y as number;
  };

  it('uses its own painter, not paintFireBomb', () => {
    expect(TRAP_PAINTERS[moth]).toBeTypeOf('function');
    expect(TRAP_PAINTERS[moth]).not.toBe(TRAP_PAINTERS[TrapKind.fireBomb]);
    const r = run(moth, armed);
    expect(r.ret).toBe(true);
    expect(polys(r.under)).toHaveLength(10);
    expect(JSON.stringify(r.glow)).not.toEqual(JSON.stringify(run(TrapKind.fireBomb, armed).glow));
  });

  it('flaps: the wing angle changes with phase', () => {
    expect(wingTip(0.1)).not.toBeCloseTo(wingTip(0.25), 3);
  });

  it('draws one static pose when time is frozen (reduced motion)', () => {
    const frozen: TrapPhase = { arm: 1, t: 1.3, urgency: 0 };
    expect(JSON.stringify(run(moth, frozen))).toEqual(JSON.stringify(run(moth, { ...frozen })));
  });
});

describe('signature trap painters hook-up (Stone Husk, Grave Tusks, Bloat Slime, Gnarlroot)', () => {
  const draw = (kind: number, owner: string, flags: { husk?: boolean; tusks?: boolean; slime?: boolean; gnarl?: boolean }): string => {
    const u = recordGfx();
    const g = recordGfx();
    paintTrap(u.gfx, g.gfx, kind, 100, 200, armed, 1, 0xc04020, undefined, owner, false, undefined, undefined, undefined, undefined, -1, undefined, flags.husk ?? false, flags.tusks ?? false, flags.slime ?? false, flags.gnarl ?? false);
    return JSON.stringify([u.calls, g.calls]);
  };
  const direct = (fn: (u: Gfx, g: Gfx) => void): string => {
    const u = recordGfx();
    const g = recordGfx();
    fn(u.gfx, g.gfx);
    return JSON.stringify([u.calls, g.calls]);
  };
  const cx = 100 + TRAP_BOX_PX / 2;
  const cy = 200 + TRAP_BOX_PX / 2;
  const cases = [
    { name: 'Stone Husk', kind: TrapKind.spike, owner: HUSK_OWNER, flag: 'husk' as const, paint: (u: Gfx, g: Gfx): void => { paintStoneHuskTrap(u, g, cx, cy, armed, 1, 0xc04020, false); } },
    { name: 'Grave Tusks', kind: TrapKind.spike, owner: TUSK_OWNER, flag: 'tusks' as const, paint: (u: Gfx, g: Gfx): void => { paintGraveTusksTrap(u, g, cx, cy, armed, 1, 0xc04020); } },
    { name: 'Bloat Slime', kind: TrapKind.puddle, owner: SLIME_OWNER, flag: 'slime' as const, paint: (u: Gfx, g: Gfx): void => { paintBloatSlimeTrap(u, g, cx, cy, armed, 1, 0xc04020); } },
    { name: 'Gnarlroot', kind: TrapKind.spike, owner: GNARL_VIEW_OWNER, flag: 'gnarl' as const, paint: (u: Gfx, g: Gfx): void => { paintGnarlrootTrap(u, g, cx, cy, armed, 1, 0xc04020, false); } },
  ];
  it('the shipped flags are off except the live Bloat Slime and Grave Tusks, so defaults draw the plain trap (live ones: their painter)', () => {
    expect([STONE_HUSK_VIEW_ENABLED, GRAVE_TUSKS_ENABLED, BLOAT_SLIME_ENABLED, GNARLROOT_VIEW_ENABLED]).toEqual([false, true, true, false]);
    for (const c of cases) {
      if (c.flag === 'slime' || c.flag === 'tusks') {
        const us = recordGfx();
        const gs = recordGfx();
        paintTrap(us.gfx, gs.gfx, c.kind, 100, 200, armed, 1, 0xc04020, undefined, c.owner);
        expect(JSON.stringify([us.calls, gs.calls])).toBe(direct(c.paint));
        continue;
      }
      const u = recordGfx();
      const g = recordGfx();
      paintTrap(u.gfx, g.gfx, c.kind, 100, 200, armed, 1, 0xc04020, undefined, c.owner);
      expect(JSON.stringify([u.calls, g.calls])).toBe(draw(c.kind, '', {}));
    }
  });
  for (const c of cases) {
    it(`${c.name}: dispatched for its owner when on, plain trap when off or for another owner`, () => {
      const on = draw(c.kind, c.owner, { [c.flag]: true });
      expect(on).toBe(direct(c.paint));
      expect(on).not.toBe(draw(c.kind, c.owner, {}));
      expect(draw(c.kind, 'nobody', { [c.flag]: true })).toBe(draw(c.kind, '', {}));
    });
  }
});

describe('Ember Flutter hook-up (Fiara Fire Bomb draws the Ember Moth)', () => {
  const draw = (kind: number, owner: string, flutter?: boolean): string => {
    const u = recordGfx();
    const g = recordGfx();
    paintTrap(u.gfx, g.gfx, kind, 100, 200, armed, 1, 0xc04020, undefined, owner, false, undefined, undefined, undefined, undefined, -1, undefined, undefined, undefined, undefined, undefined, flutter);
    return JSON.stringify([u.calls, g.calls]);
  };
  const moth = (): string => {
    const u = recordGfx();
    const g = recordGfx();
    TRAP_PAINTERS[TrapKind.moth]?.(u.gfx, g.gfx, 100 + TRAP_BOX_PX / 2, 200 + TRAP_BOX_PX / 2, armed, 1, 0xc04020);
    return JSON.stringify([u.calls, g.calls]);
  };
  it('is on in the shipped build', () => {
    expect(EMBER_FLUTTER_ENABLED).toBe(true);
    expect(draw(TrapKind.fireBomb, FLUTTER_OWNER)).toBe(draw(TrapKind.fireBomb, FLUTTER_OWNER, true));
  });
  it("with the flag on, Fiara's Fire Bomb dispatches to paintEmberMoth", () => {
    expect(draw(TrapKind.fireBomb, FLUTTER_OWNER, true)).toBe(moth());
    expect(draw(TrapKind.fireBomb, FLUTTER_OWNER, true)).not.toBe(draw(TrapKind.fireBomb, '', true));
  });
  it('the moth wing span is readable (at least 76 px armed, up from about 36) and wing alpha is strong, also in the static reduced-motion pose', () => {
    expect(MOTH_SCALE).toBeGreaterThanOrEqual(2.2);
    for (const t of [0, 0.4, 1.3]) {
      const u = recordGfx();
      const g = recordGfx();
      TRAP_PAINTERS[TrapKind.moth]?.(u.gfx, g.gfx, 100, 100, { arm: 1, t, urgency: 0 }, 1, 0xc04020);
      const xs = polys(u.calls).flat().map((q) => q.x);
      expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThanOrEqual(76);
      const rim = g.calls.find((c) => c.fn === 'lineStyle');
      expect(rim?.args[2] as number).toBeCloseTo(MOTH_RIM_ALPHA, 5);
    }
  });
  it('each wing is a curved two-lobe shape: the upper lobe is taller than the lower, both with many points', () => {
    const { upper, lower } = mothWingLobes(100, 100, MOTH_SCALE, 1, 1);
    const h = (pts: Pt[]): number => Math.max(...pts.map((q) => q.y)) - Math.min(...pts.map((q) => q.y));
    expect(h(upper)).toBeGreaterThan(h(lower) * 1.5);
    expect(upper.length).toBeGreaterThanOrEqual(10);
    expect(lower.length).toBeGreaterThanOrEqual(10);
  });
  it('the body ellipse and antenna strokes are drawn after every wing fill and stroke', () => {
    const u = recordGfx();
    const g = recordGfx();
    TRAP_PAINTERS[TrapKind.moth]?.(u.gfx, g.gfx, 100, 100, armed, 1, 0xc04020);
    const lastWing = u.calls.map((c) => c.fn).lastIndexOf('fillPoints');
    const body = u.calls.findIndex((c, i) => i > lastWing && c.fn === 'fillEllipse' && c.args[2] as number < (c.args[3] as number));
    expect(lastWing).toBeGreaterThan(0);
    expect(body).toBeGreaterThan(lastWing);
    const strokes = g.calls.filter((c) => c.fn === 'strokePoints');
    const wingStrokes = strokes.filter((c) => c.args[1] === true);
    const antennae = strokes.filter((c) => c.args[1] === false);
    expect(wingStrokes.length).toBeGreaterThanOrEqual(4);
    expect(antennae).toHaveLength(2);
    expect(g.calls.indexOf(antennae[0] as GfxCall)).toBeGreaterThan(g.calls.indexOf(wingStrokes[wingStrokes.length - 1] as GfxCall));
  });
  it('wings use stacked orange-to-ember fills of rising brightness', () => {
    const u = recordGfx();
    TRAP_PAINTERS[TrapKind.moth]?.(u.gfx, recordGfx().gfx, 100, 100, armed, 1, 0xc04020);
    expect(u.calls.filter((c) => c.fn === 'fillPoints').length).toBeGreaterThanOrEqual(10);
    const tones = new Set(u.calls.filter((c, i) => c.fn === 'fillStyle' && u.calls[i + 1]?.fn === 'fillPoints').map((c) => c.args[0]));
    expect(tones.size).toBeGreaterThanOrEqual(3);
  });
  it('wing fills are opaque (effective alpha >= 0.85, also arming at 0.5 trap alpha scaled) in raw orange-to-ember colours, rim about 0.7, dark veins', () => {
    for (const t of [0, 0.7, 1.3]) {
      const u = recordGfx();
      const g = recordGfx();
      TRAP_PAINTERS[TrapKind.moth]?.(u.gfx, g.gfx, 100, 100, { arm: 1, t, urgency: 0 }, 1, 0xff9a3a);
      const fills = u.calls.map((c, i) => ({ c, n: u.calls[i + 1] })).filter((x) => x.c.fn === 'fillStyle' && x.n?.fn === 'fillPoints').map((x) => x.c.args as number[]);
      expect(fills).toHaveLength(10);
      for (const [, alpha] of fills) expect(alpha).toBeGreaterThanOrEqual(0.85);
      expect(MOTH_FILL_ALPHA).toBeGreaterThanOrEqual(0.85);
      expect(new Set(fills.map((f) => f[0]))).toEqual(new Set([MOTH_WING_OUTER, MOTH_WING_MID, MOTH_WING_INNER]));
      // darker ember towards the body: the first fill of each wing is the brightest stack and the last the darkest
      const lum = (c: number): number => ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11;
      expect(lum(MOTH_WING_OUTER)).toBeGreaterThan(lum(MOTH_WING_MID));
      expect(lum(MOTH_WING_MID)).toBeGreaterThan(lum(MOTH_WING_INNER));
      expect(u.calls.filter((c) => c.fn === 'lineStyle' && c.args[1] === MOTH_VEIN_COLOR).length).toBeGreaterThanOrEqual(6);
      const rims = g.calls.filter((c) => c.fn === 'lineStyle' && c.args[2] === MOTH_RIM_ALPHA);
      expect(rims.length).toBeGreaterThanOrEqual(4);
    }
  });
  it('the flap pose follows the tick-driven phase: different ticks give different poses, equal phase equal pose', () => {
    const at = (t: number): string => {
      const u = recordGfx();
      TRAP_PAINTERS[TrapKind.moth]?.(u.gfx, recordGfx().gfx, 100, 100, { arm: 1, t, urgency: 0 }, 1, 0xc04020);
      return JSON.stringify(u.calls);
    };
    expect(at(0.4)).not.toBe(at(0.52));
    expect(at(0.4)).toBe(at(0.4));
  });
  it('another owner, another kind or the flag off gets the plain painter', () => {
    const plain = draw(TrapKind.fireBomb, '', false);
    expect(draw(TrapKind.fireBomb, 'nobody', true)).toBe(plain);
    expect(draw(TrapKind.fireBomb, FLUTTER_OWNER, false)).toBe(plain);
    expect(draw(TrapKind.puddle, FLUTTER_OWNER, true)).toBe(draw(TrapKind.puddle, '', false));
  });
});
