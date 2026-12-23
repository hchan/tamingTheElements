import { describe, expect, it } from 'vitest';
import { BLOAT_SLIME_ENABLED, EMBER_FLUTTER_ENABLED, FLUTTER_OWNER, GNARL_OWNER, GNARLROOT_ENABLED, GRAVE_TUSKS_ENABLED, SHELL_OWNER, SLIME_OWNER, STONE_SHELL_ENABLED, TRAP_BOX_PX, TUSK_OWNER, TrapKind } from '@core/index';
import { paintStoneHuskTrap } from './stone-husk-paint';
import { paintGraveTusksTrap } from './grave-tusks-paint';
import { paintBloatSlimeTrap } from './bloat-slime-paint';
import { paintGnarlrootTrap } from './gnarlroot-paint';
import { MOTH_SCALE, mothWingLobes, TRAP_PAINTERS, paintTrap } from './trap-paint';
import type { TrapPhase } from './trap-fx';
import { MOTH_FILL_ALPHA, MOTH_RIM_ALPHA, MOTH_VEIN_COLOR, MOTH_WING_INNER, MOTH_WING_MID, MOTH_WING_OUTER } from './moth-wing';
import { recordGfx, type GfxCall } from './record-gfx-testkit';
import { armed, polys, run, type Gfx, type Pt } from './trap-paint-testkit';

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
    { name: 'Stone Husk', kind: TrapKind.spike, owner: SHELL_OWNER, flag: 'husk' as const, paint: (u: Gfx, g: Gfx): void => { paintStoneHuskTrap(u, g, cx, cy, armed, 1, 0xc04020, false); } },
    { name: 'Grave Tusks', kind: TrapKind.spike, owner: TUSK_OWNER, flag: 'tusks' as const, paint: (u: Gfx, g: Gfx): void => { paintGraveTusksTrap(u, g, cx, cy, armed, 1, 0xc04020); } },
    { name: 'Bloat Slime', kind: TrapKind.puddle, owner: SLIME_OWNER, flag: 'slime' as const, paint: (u: Gfx, g: Gfx): void => { paintBloatSlimeTrap(u, g, cx, cy, armed, 1, 0xc04020); } },
    { name: 'Gnarlroot', kind: TrapKind.spike, owner: GNARL_OWNER, flag: 'gnarl' as const, paint: (u: Gfx, g: Gfx): void => { paintGnarlrootTrap(u, g, cx, cy, armed, 1, 0xc04020, false); } },
  ];
  it('the shipped flags are off except the live Bloat Slime, Grave Tusks and Gnarlroot, so defaults draw the plain trap (live ones: their painter)', () => {
    expect([STONE_SHELL_ENABLED, GRAVE_TUSKS_ENABLED, BLOAT_SLIME_ENABLED, GNARLROOT_ENABLED]).toEqual([false, true, true, true]);
    for (const c of cases) {
      if (c.flag === 'slime' || c.flag === 'tusks' || c.flag === 'gnarl') {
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
