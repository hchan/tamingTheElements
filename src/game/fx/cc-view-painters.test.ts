import type Phaser from 'phaser';
import type { RenderCharacter, RenderProjectile, RenderStatus, RenderView } from '@core/index';
import { describe, expect, it } from 'vitest';
import { CC_GYRE_COLOR, CC_LINE_STRIDE, CC_LOOKS, CC_TIER_CAPS, CcLineKind, CcTracker, MAX_CC_SEGS_TOTAL, makeCcOut, makeRead } from './cc-fx';
import { CELL } from './cc-view-atlas';
import { FlashGate } from './flash-gate';
import { mute } from './grim-fx';
import {
  BENCHED_OR_DEAD, CC_DEPTH, SLOTS, drawCrack, drawLines, drawPuff, drawRing, onMelee, onStatus, onTeam, resetCcPaint, visitHero,
  type CcPaint, type CcRow,
} from './cc-view-painters';

interface Call { fn: string; args: unknown[] }
interface Rec { calls: Call[]; style: { w: number; color: number; a: number }[]; g: Phaser.GameObjects.Graphics }

/** Records lineStyle (width, colour, alpha) and every stroke; each stroke is paired with the style active at the time. */
function recGraphics(): Rec {
  const calls: Call[] = [];
  const style: Rec['style'] = [];
  let cur = { w: 0, color: 0, a: 0 };
  const o: Record<string, unknown> = {
    lineStyle: (w: number, color: number, a: number) => { cur = { w, color, a }; return o; },
    lineBetween: (...args: unknown[]) => { calls.push({ fn: 'lineBetween', args }); style.push(cur); return o; },
    strokeEllipse: (...args: unknown[]) => { calls.push({ fn: 'strokeEllipse', args }); style.push(cur); return o; },
    setDepth: () => o, setBlendMode: () => o,
  };
  return { calls, style, g: o as unknown as Phaser.GameObjects.Graphics };
}

interface ImgRec { frame: string; x: number; y: number; sx: number; sy: number; rot: number; alpha: number; tint: number; blend: number; depth: number; visible: boolean }
function fakeArena(): { scene: Phaser.Scene; imgs: ImgRec[]; gfx: Rec[] } {
  const imgs: ImgRec[] = [];
  const gfx: Rec[] = [];
  const scene = {
    add: {
      image: (_x: number, _y: number, _k: string, frame: string) => {
        const r: ImgRec = { frame, x: 0, y: 0, sx: 1, sy: 1, rot: 0, alpha: 1, tint: 0, blend: -1, depth: 0, visible: false };
        imgs.push(r);
        const o: Record<string, unknown> = {
          frame: { get name() { return r.frame; } },
          get depth() { return r.depth; },
          setFrame: (f: string) => { r.frame = f; return o; },
          setVisible: (v: boolean) => { r.visible = v; return o; },
          setPosition: (x: number, y: number) => { r.x = x; r.y = y; return o; },
          setScale: (x: number, y: number) => { r.sx = x; r.sy = y; return o; },
          setRotation: (v: number) => { r.rot = v; return o; },
          setAlpha: (v: number) => { r.alpha = v; return o; },
          setTint: (v: number) => { r.tint = v; return o; },
          setBlendMode: (v: number) => { r.blend = v; return o; },
          setDepth: (v: number) => { r.depth = v; return o; },
        };
        return o;
      },
      graphics: () => {
        const g = recGraphics();
        gfx.push(g); return g.g;
      },
    },
  };
  return { scene: scene as unknown as Phaser.Scene, imgs, gfx };
}

interface Opts { arcade?: Record<string, unknown>; statuses?: RenderStatus[] }
function makePaint(o: Opts = {}): { s: CcPaint; arena: ReturnType<typeof fakeArena> } {
  const arena = fakeArena();
  const view = {
    arcade: () => o.arcade,
    forEachStatus: (_id: number, cb: (st: RenderStatus) => void) => { for (const st of o.statuses ?? []) cb(st); },
  } as unknown as RenderView;
  const s: CcPaint = {
    arena: arena.scene, view, tracker: new CcTracker(), read: makeRead(), box: { x: 100, y: 200, w: 80, h: 160 },
    gate: new FlashGate(), out: makeCcOut(CC_TIER_CAPS.full.parts, CC_TIER_CAPS.full.segs),
    imgs: [], rows: [] as CcRow[],
    ringSeq: new Int32Array(SLOTS), ringBorn: new Float64Array(SLOTS).fill(-1e9), crackSeq: new Int32Array(SLOTS),
    wallPrev: new Uint8Array(SLOTS), puffBorn: new Float64Array(SLOTS).fill(-1e9),
    puffX: new Float32Array(SLOTS), puffY: new Float32Array(SLOTS), puffDir: new Int8Array(SLOTS),
    teamX: new Float64Array(2), teamSeen: new Uint8Array(2), meleeLive: new Uint8Array(2),
    tier: 'full', gfx: undefined, glow: undefined,
    tick: 0, fracTick: 0, reducedNow: false, contrastNow: false,
    nRows: 0, usedParts: 0, usedSegs: 0, nRing: 0, nCrack: 0, nPuff: 0,
    sRing: 0, sCrack: 0, sPuff: 0, sDenied: 0, frozenSeen: 0, slowSeen: 0, lockedLeft: 0, slowLeft: 0,
  };
  return { s, arena };
}

function putLine(s: CcPaint, i: number, v: [number, number, number, number, number, number]): void {
  s.out.lines.set(v, i * CC_LINE_STRIDE);
}
const st = (id: number, expireTick: number): RenderStatus => ({ id, expireTick }) as unknown as RenderStatus;
const proj = (team: number): RenderProjectile => ({ team }) as unknown as RenderProjectile;
const hero = (over: Partial<RenderCharacter> = {}): RenderCharacter =>
  ({ id: 0, team: 0, flags: 0, x: 400, y: 500, px: 400, py: 500, w: 80, h: 160, ...over }) as unknown as RenderCharacter;

describe('drawLines', () => {
  it('draws a gyre as an additive glow plus a solid core, scaled by alpha', () => {
    const { s } = makePaint();
    const g = recGraphics();
    const add = recGraphics();
    putLine(s, 0, [1, 2, 3, 4, 0.5, CcLineKind.gyre]);
    drawLines(s, g.g, add.g, 1);
    expect(add.calls).toEqual([{ fn: 'lineBetween', args: [1, 2, 3, 4] }]);
    expect(add.style[0]).toEqual({ w: 11, color: CC_GYRE_COLOR, a: 0.5 * 0.28 });
    expect(g.calls).toEqual([{ fn: 'lineBetween', args: [1, 2, 3, 4] }]);
    expect(g.style[0]).toEqual({ w: 3, color: CC_GYRE_COLOR, a: 0.6 });
    expect(s.usedSegs).toBe(1);
  });

  it('high contrast swaps the glow for a black underlay and clamps the core alpha at 0.95', () => {
    const { s } = makePaint();
    s.contrastNow = true;
    const g = recGraphics();
    const add = recGraphics();
    putLine(s, 0, [0, 0, 5, 5, 0.9, CcLineKind.gyre]);
    drawLines(s, g.g, add.g, 1);
    expect(add.calls).toHaveLength(0);
    expect(g.style).toEqual([{ w: 5, color: 0, a: 0.5 * Math.fround(0.9) }, { w: 3, color: CC_GYRE_COLOR, a: 0.95 }]);
  });

  it('strands get a dark underlay (6 px) under a 3 px muted core; scuffs one 2.5 px stroke', () => {
    const { s } = makePaint();
    const g = recGraphics();
    const add = recGraphics();
    putLine(s, 0, [0, 0, 1, 1, 1, CcLineKind.strand]);
    putLine(s, 1, [0, 0, 2, 2, 1, CcLineKind.scuff]);
    drawLines(s, g.g, add.g, 2);
    expect(g.style).toEqual([
      { w: 6, color: 0x1c1a14, a: 0.6 },
      { w: 3, color: mute(0x8a8060), a: 1 },
      { w: 2.5, color: mute(0xb0a48a), a: 1 },
    ]);
    expect(add.calls).toHaveLength(0);
    s.contrastNow = true;
    const g2 = recGraphics();
    putLine(s, 0, [0, 0, 2, 2, 1, CcLineKind.scuff]);
    drawLines(s, g2.g, add.g, 1);
    expect(g2.style).toEqual([{ w: 4, color: 0, a: 0.45 }, { w: 2.5, color: mute(0xb0a48a), a: 1 }]);
  });

  it('skips near-invisible lines without counting them, and stops at the segment budget', () => {
    const { s } = makePaint();
    const g = recGraphics();
    putLine(s, 0, [0, 0, 1, 1, 0.01, CcLineKind.scuff]);
    putLine(s, 1, [0, 0, 1, 1, 0.5, CcLineKind.scuff]);
    drawLines(s, g.g, g.g, 2);
    expect(g.calls).toHaveLength(1);
    expect(s.usedSegs).toBe(1);
    s.usedSegs = MAX_CC_SEGS_TOTAL;
    drawLines(s, g.g, g.g, 2);
    expect(g.calls).toHaveLength(1);
  });
});

describe('drawCrack', () => {
  it('draws six rays of two jagged halves, each with underlay, core and glow, and charges 12 segments', () => {
    const { s } = makePaint();
    const g = recGraphics();
    const add = recGraphics();
    drawCrack(s, g.g, add.g, 0, 3);
    expect(g.calls).toHaveLength(6 * 4);
    expect(add.calls).toHaveLength(6);
    expect(s.usedSegs).toBe(12);
    // First ray starts at the body centre; alpha is 0.85 at u=0, underlay 0.7 of that.
    expect(g.calls[0]?.args.slice(0, 2)).toEqual([140, 280]);
    expect(g.style[0]).toEqual({ w: 4, color: 0x0c1014, a: 0.85 * 0.7 });
    expect(g.style[2]).toEqual({ w: 1.6, color: CC_LOOKS.locked.color, a: 0.85 });
    expect(add.style[0]).toEqual({ w: 7, color: CC_LOOKS.locked.color, a: 0.85 * 0.25 });
    // Ray 0 ends at centre + dir * len: len = 160 * 0.5 * 0.9 * (0.55 + 0.45 * 0) = 39.6.
    const end = add.calls[0]?.args as number[];
    expect(end[2]).toBeCloseTo(140 + 0.9 * 39.6, 6);
    expect(end[3]).toBeCloseTo(280 - 0.3 * 39.6, 6);
  });

  it('fades with u, grows to full length, and reduced motion skips the growth', () => {
    const { s } = makePaint();
    const a = recGraphics();
    drawCrack(s, a.g, a.g, 0.4, 0);
    expect(a.style[0]?.a).toBeCloseTo(0.85 * 0.6 * 0.7, 9);
    const start = recGraphics();
    drawCrack(s, start.g, recGraphics().g, 0, 0);
    const full = recGraphics();
    drawCrack(s, full.g, recGraphics().g, 1, 0);
    const reach = (r: Rec): number => Math.abs(((r.calls[1]?.args as number[])[2] ?? 0) - 140);
    expect(reach(full)).toBeGreaterThan(reach(start) * 1.5);
    expect(reach(full)).toBeCloseTo(0.9 * 160 * 0.5 * 0.9, 6); // ray 0 at full growth: dir.x * half height * length factor
    s.reducedNow = true;
    const red = recGraphics();
    drawCrack(s, red.g, recGraphics().g, 0, 0);
    expect(reach(red)).toBeCloseTo(reach(full), 6);
  });

  it('high contrast drops the glow, and a nearly spent budget draws no rays', () => {
    const { s } = makePaint();
    s.contrastNow = true;
    const g = recGraphics();
    const add = recGraphics();
    drawCrack(s, g.g, add.g, 0.5, 0);
    expect(add.calls).toHaveLength(0);
    s.usedSegs = MAX_CC_SEGS_TOTAL - 1;
    const g2 = recGraphics();
    drawCrack(s, g2.g, add.g, 0.5, 0);
    expect(g2.calls).toHaveLength(0);
  });
});

describe('drawRing', () => {
  it('strokes an elliptical ring at 55 % body height that grows and fades over 14 ticks', () => {
    const { s } = makePaint();
    const g = recGraphics();
    const add = recGraphics();
    drawRing(s, g.g, add.g, 0);
    expect(add.calls).toEqual([{ fn: 'strokeEllipse', args: [140, 288, 80 * 1.5 * 0.35, 160 * 0.7 * 0.35, 24] }]);
    expect(add.style[0]).toEqual({ w: 9, color: mute(0xc8d4d0), a: 0.3 });
    expect(g.style[0]).toEqual({ w: 2.5, color: mute(0xc8d4d0), a: 0.85 });
    expect(s.nRing).toBe(1);
    const late = recGraphics();
    drawRing(s, late.g, add.g, 7);
    expect(late.style[0]?.a).toBeCloseTo(0.85 * 0.5, 9);
    expect(late.calls[0]?.args[2]).toBeCloseTo(120 * (0.35 + 0.65 * 0.5), 9);
  });

  it('is skipped once faded; reduced motion fades within 6 ticks at a fixed size; contrast uses a black underlay', () => {
    const { s } = makePaint();
    const g = recGraphics();
    drawRing(s, g.g, g.g, 14);
    expect(g.calls).toHaveLength(0);
    expect(s.nRing).toBe(0);
    s.reducedNow = true;
    drawRing(s, g.g, g.g, 6);
    expect(g.calls).toHaveLength(0);
    drawRing(s, g.g, g.g, 3);
    expect(g.calls[0]?.args[2]).toBeCloseTo(120 * 0.6, 9);
    expect(g.style[1]?.a).toBeCloseTo(0.85 * 0.5, 9);
    s.contrastNow = true;
    const c = recGraphics();
    const add = recGraphics();
    drawRing(s, c.g, add.g, 3);
    expect(add.calls).toHaveLength(0);
    expect(c.style[0]).toEqual({ w: 5, color: 0, a: 0.25 });
  });
});

describe('drawPuff', () => {
  it('places two tinted puff images, the second smaller, behind and lower, and counts one puff', () => {
    const { s, arena } = makePaint();
    s.puffX[2] = 180;
    s.puffY[2] = 328;
    s.puffDir[2] = 1;
    drawPuff(s, 2, 0, 6.26);
    expect(arena.imgs).toHaveLength(2);
    const [a, b] = arena.imgs;
    expect(a).toMatchObject({ frame: 'puff', x: 180, y: 328, rot: 0, tint: mute(0x9a9486), blend: 0, depth: 6.26, visible: true });
    expect(a?.alpha).toBeCloseTo(0.7, 9);
    expect(b).toMatchObject({ x: 174, rot: 0.9, tint: mute(0x9a9486) });
    expect(b?.y).toBeCloseTo(328 - 0, 9);
    expect(b?.alpha).toBeCloseTo(0.49, 9);
    expect(b?.sx).toBeCloseTo((a?.sx ?? 0) * 0.7, 9);
    expect(b?.sy).toBeCloseTo((b?.sx ?? 0) * 0.8, 9);
    expect(s.usedParts).toBe(2);
    expect(s.nPuff).toBe(1);
  });

  it('rises with age, reduced motion holds still, and a faded puff draws nothing', () => {
    const { s, arena } = makePaint();
    s.puffY[0] = 300;
    drawPuff(s, 0, 7, CC_DEPTH);
    expect(arena.imgs[0]?.y).toBeCloseTo(300 - 0.5 * 12, 9);
    expect(arena.imgs[1]?.y).toBeCloseTo(300 - 0.5 * 24, 9);
    s.reducedNow = true;
    drawPuff(s, 0, 2, CC_DEPTH);
    expect(arena.imgs[2]?.y).toBe(300);
    const n = s.usedParts;
    drawPuff(s, 0, 14, CC_DEPTH);
    expect(s.usedParts).toBe(n);
    expect(s.nPuff).toBe(2);
  });
});

describe('status and team read-outs', () => {
  it('maps status ids to the read, remaining ticks from the current tick, floored at 1 for timed ones', () => {
    const { s } = makePaint();
    s.tick = 100;
    onStatus(s, st(11, 130));
    onStatus(s, st(12, 90));
    onStatus(s, st(13, 110));
    onStatus(s, st(10, 101));
    expect(s.read).toMatchObject({ icedLeft: 30, downedLeft: 1, silencedLeft: 10, dazedLeft: 1 });
    onStatus(s, st(5, 150));
    onStatus(s, st(5, 120));
    expect(s.frozenSeen).toBe(1);
    expect(s.lockedLeft).toBe(50);
    onStatus(s, st(6, 140));
    onStatus(s, st(9, 160));
    expect(s.slowSeen).toBe(1);
    expect(s.slowLeft).toBe(60);
    onStatus(s, st(99, 500));
    expect(s.lockedLeft).toBe(50);
  });

  it('melee marks only teams 0 and 1; onTeam records the centre x of live heroes only', () => {
    const { s } = makePaint();
    onMelee(s, proj(1));
    onMelee(s, proj(7));
    expect([...s.meleeLive]).toEqual([0, 1]);
    onTeam(s, hero({ team: 1, x: 300, w: 80 }));
    expect(s.teamX[1]).toBe(340);
    expect(s.teamSeen[1]).toBe(1);
    onTeam(s, hero({ team: 0, x: 10, flags: BENCHED_OR_DEAD & 16 }));
    onTeam(s, hero({ team: 2, x: 10 }));
    expect([...s.teamSeen]).toEqual([0, 1]);
  });
});

describe('visitHero', () => {
  const still = (): number => 1;
  it('a hero with no control state draws nothing and adds no row', () => {
    const { s, arena } = makePaint();
    visitHero(s, hero(), still, still);
    expect(s.nRows).toBe(0);
    expect(s.usedParts).toBe(0);
    expect(arena.imgs).toHaveLength(0);
  });

  it('benched heroes reset their tracker slot and draw nothing', () => {
    const { s, arena } = makePaint({ statuses: [st(11, 200)] });
    s.tick = 10;
    visitHero(s, hero({ id: 3 }), still, still);
    expect(s.tracker.state(3).kind).not.toBe('none');
    const parts = s.usedParts;
    visitHero(s, hero({ id: 3, flags: 16 }), still, still);
    expect(s.tracker.state(3).kind).toBe('none');
    expect(s.usedParts).toBe(parts);
    expect(arena.imgs.length).toBe(parts);
  });

  it('an iced hero gets parts and lines from the first frame, a row, depth-sorted images and one shared graphics pair', () => {
    const { s, arena } = makePaint({ statuses: [st(11, 200)] });
    s.tick = 10;
    visitHero(s, hero({ id: 1, team: 1 }), still, still);
    visitHero(s, hero({ id: 0 }), still, still);
    expect(arena.gfx).toHaveLength(2);
    expect(s.nRows).toBe(2);
    expect(s.rows[0]).toMatchObject({ id: 1, kind: 'iced' });
    const row = s.rows[0];
    expect(row?.parts).toBeGreaterThan(0);
    expect(s.usedParts).toBeGreaterThan(0);
    expect(s.usedParts).toBe(arena.imgs.length);
    expect(arena.imgs.every((i) => i.visible && i.alpha <= 1)).toBe(true);
    expect((row?.back ?? 0) + (row?.front ?? 0)).toBeLessThanOrEqual(row?.parts ?? 0);
    expect(s.usedSegs).toBe((s.rows[0]?.segs ?? 0) + (s.rows[1]?.segs ?? 0));
  });

  it('look parts become images sized 1.7x the part size over the atlas cell, with the part tint and a depth by side', () => {
    const { s, arena } = makePaint({ statuses: [st(11, 200)] });
    s.tick = 10;
    visitHero(s, hero(), still, still);
    const parts = s.out.parts.slice(0, s.out.nParts).filter((p) => p.alpha > 0.01);
    expect(parts.length).toBe(arena.imgs.length);
    parts.forEach((p, i) => {
      const im = arena.imgs[i];
      expect(im?.sx).toBeCloseTo((p.size * 1.7) / CELL, 9);
      expect(im).toMatchObject({ frame: p.frame, x: p.x, y: p.y, tint: p.color, blend: 0 });
      expect(im?.depth).toBe(p.behind ? -0.2 : p.front ? CC_DEPTH + 0.01 : CC_DEPTH - 0.01);
    });
  });

  it('a wall bounce latches one puff, drawn at the foe-facing edge, and is not re-latched while it persists', () => {
    const { s, arena } = makePaint({ arcade: { stunLeft: () => 0, rootLeft: () => 0, rootImmuneLeft: () => 0, mireLeft: () => 0, kbSpeed: () => 0, wallBounced: () => true } });
    s.tick = 5;
    s.fracTick = 5;
    s.teamX[1] = 100;
    s.teamSeen[1] = 1;
    visitHero(s, hero({ id: 0, team: 0, x: 400 }), still, still);
    expect(s.sPuff).toBe(1);
    expect(s.puffDir[0]).toBe(-1);
    expect(s.nPuff).toBe(1);
    expect(arena.imgs.filter((i) => i.frame === 'puff')).toHaveLength(2);
    visitHero(s, hero({ id: 0, team: 0, x: 400 }), still, still);
    expect(s.sPuff).toBe(1);
  });
});

describe('resetCcPaint', () => {
  it('clears the tracker and every per-hero latch, leaving team and counter state alone', () => {
    const { s } = makePaint({ statuses: [st(11, 200)] });
    s.tick = 10;
    visitHero(s, hero({ id: 3 }), () => 1, () => 1);
    expect(s.tracker.state(3).kind).not.toBe('none');
    s.ringBorn[3] = 7;
    s.puffBorn[3] = 8;
    s.wallPrev[3] = 1;
    s.ringSeq[3] = 4;
    s.crackSeq[3] = 5;
    s.teamSeen[1] = 1;
    resetCcPaint(s);
    expect(s.tracker.state(3).kind).toBe('none');
    expect(s.ringBorn.every((v) => v === -1e9)).toBe(true);
    expect(s.puffBorn.every((v) => v === -1e9)).toBe(true);
    expect(s.wallPrev.every((v) => v === 0)).toBe(true);
    expect(s.ringSeq.every((v) => v === 0)).toBe(true);
    expect(s.crackSeq.every((v) => v === 0)).toBe(true);
    expect(s.teamSeen[1]).toBe(1);
  });
});
