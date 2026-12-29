import type Phaser from 'phaser';
import type { RenderCharacter, RenderProjectile, RenderStatus, RenderView } from '@core/index';
import { CC_LINE_STRIDE, CC_TIER_CAPS, CcTracker, makeCcOut, makeRead } from './cc-fx';
import { FlashGate } from './flash-gate';
import { SLOTS, type CcPaint, type CcRow } from './cc-view-painters';

export interface Call { fn: string; args: unknown[] }

export interface Rec { calls: Call[]; style: { w: number; color: number; a: number }[]; g: Phaser.GameObjects.Graphics }

/** Records lineStyle (width, colour, alpha) and every stroke; each stroke is paired with the style active at the time. */
export function recGraphics(): Rec {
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

export interface ImgRec { frame: string; x: number; y: number; sx: number; sy: number; rot: number; alpha: number; tint: number; blend: number; depth: number; visible: boolean }
export function fakeArena(): { scene: Phaser.Scene; imgs: ImgRec[]; gfx: Rec[] } {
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

/** `view` replaces the stub read-outs with a real one (tests that drive the painters from a sim). */
export interface Opts { arcade?: Record<string, unknown>; statuses?: RenderStatus[]; view?: RenderView }
export function makePaint(o: Opts = {}): { s: CcPaint; arena: ReturnType<typeof fakeArena> } {
  const arena = fakeArena();
  const view = o.view ?? {
    arcade: () => o.arcade,
    forEachStatus: (_id: number, cb: (st: RenderStatus) => void) => { for (const st of o.statuses ?? []) cb(st); },
  } as unknown as RenderView;
  const s: CcPaint = {
    arena: arena.scene, view, tracker: new CcTracker(), read: makeRead(), box: { x: 100, y: 200, w: 80, h: 160 },
    gate: new FlashGate(), out: makeCcOut(CC_TIER_CAPS.full.parts, CC_TIER_CAPS.full.segs),
    imgs: [], rows: [] as CcRow[],
    ringSeq: new Int32Array(SLOTS), ringBorn: new Float64Array(SLOTS).fill(-1e9), crackSeq: new Int32Array(SLOTS),
    wallPrev: new Uint8Array(SLOTS), puffBorn: new Float64Array(SLOTS).fill(-1e9),
    puffX: new Float32Array(SLOTS), puffY: new Float32Array(SLOTS), puffDir: new Int8Array(SLOTS), puffRise: new Int8Array(SLOTS),
    teamX: new Float64Array(2), teamSeen: new Uint8Array(2), meleeLive: new Uint8Array(2),
    tier: 'full', gfx: undefined, glow: undefined,
    tick: 0, fracTick: 0, reducedNow: false, contrastNow: false,
    nRows: 0, usedParts: 0, usedSegs: 0, nRing: 0, nCrack: 0, nPuff: 0,
    sRing: 0, sCrack: 0, sPuff: 0, sDenied: 0, frozenSeen: 0, slowSeen: 0, lockedLeft: 0, slowLeft: 0,
  };
  return { s, arena };
}

export function putLine(s: CcPaint, i: number, v: [number, number, number, number, number, number]): void {
  s.out.lines.set(v, i * CC_LINE_STRIDE);
}
export const st = (id: number, expireTick: number): RenderStatus => ({ id, expireTick }) as unknown as RenderStatus;
export const proj = (team: number): RenderProjectile => ({ team }) as unknown as RenderProjectile;
export const hero = (over: Partial<RenderCharacter> = {}): RenderCharacter =>
  ({ id: 0, team: 0, flags: 0, x: 400, y: 500, px: 400, py: 500, w: 80, h: 160, ...over }) as unknown as RenderCharacter;

