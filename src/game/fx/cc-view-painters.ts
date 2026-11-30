import type Phaser from 'phaser';
import { EntityFlag, arcadePlayfield, type RenderCharacter, type RenderProjectile, type RenderStatus, type RenderView } from '@core/index';
import { arcadeHeroScale, visualBox, type Box } from '../views/hero-scale';
import {
  CC_GYRE_COLOR, CC_LINE_STRIDE, CC_LOOKS, CcLineKind, MAX_CC_PARTS_TOTAL, MAX_CC_SEGS_TOTAL, ccParts, ccReleaseParts, releaseTicks,
  type CcKindOrNone, type CcOut, type CcRead, type CcRelease, type CcState, type CcTracker,
} from './cc-fx';
import type { FlashGate } from './flash-gate';
import { hash01, mute } from './grim-fx';
import { ATLAS_KEY, CELL } from './cc-view-atlas';
import type { IdleTier } from './idle-aura';

/** Per-status painters for the crowd-control overlay (split from cc-view.ts, pure move; mountCcView owns lifecycle and the frame loop). */
export const CC_DEPTH = 6.25;
const BACK_DEPTH = CC_DEPTH - 0.01;
const FRONT_DEPTH = CC_DEPTH + 0.01;
/** Far half of an orbit: behind the hero (0), over the hero's shadow and aura. */
const BEHIND_DEPTH = -0.2;
const ADD = 1; // Phaser.BlendModes.ADD
export const BENCHED_OR_DEAD = 16 | 32;
export const SLOTS = 64;
const STATUS_FREEZE = 5;
const STATUS_SLOW = 6;
const STATUS_TIDE = 9;
const [STATUS_DAZED, STATUS_ICED, STATUS_DOWNED, STATUS_SILENCED] = [10, 11, 12, 13];

/** Parts are sized for a faint accent; the real 160 px hero wants a lift. */
const SIZE_BOOST = 1.7;
const RING_TICKS = 14;
const PUFF_TICKS = 14;
const CRACK_RAYS = 6;
const GLOW_FRAMES: Readonly<Record<string, boolean>> = {};
const MUCK_UNDER = 0x1c1a14;
const STRAND_COLOR = mute(0x8a8060);
const SCUFF_COLOR = mute(0xb0a48a);
const RING_COLOR = mute(0xc8d4d0);
const PUFF_COLOR = mute(0x9a9486);
/** Crack rays: unit directions (no trig) and a length factor. */
const RAY_X = [0.9, 0.5, -0.4, -0.9, -0.5, 0.35];
const RAY_Y = [-0.3, -0.85, -0.9, 0.2, 0.85, 0.9];
const RAY_LEN = [0.9, 0.7, 0.8, 0.85, 0.65, 0.75];

export interface CcRow { id: number; kind: CcKindOrNone; release: CcRelease; parts: number; segs: number; age: number; back: number; front: number }

/** Everything the painters share; mountCcView owns one and resets the per-frame counters in `draw`. */
export interface CcPaint {
  readonly arena: Phaser.Scene;
  readonly view: RenderView;
  readonly tracker: CcTracker;
  readonly gate: FlashGate;
  readonly out: CcOut;
  readonly read: CcRead;
  readonly box: Box;
  readonly imgs: Phaser.GameObjects.Image[];
  readonly rows: CcRow[];
  readonly ringSeq: Int32Array;
  readonly ringBorn: Float64Array;
  readonly crackSeq: Int32Array;
  readonly wallPrev: Uint8Array;
  readonly puffBorn: Float64Array;
  readonly puffX: Float32Array;
  readonly puffY: Float32Array;
  readonly puffDir: Int8Array;
  readonly teamX: Float64Array;
  readonly teamSeen: Uint8Array;
  readonly meleeLive: Uint8Array;
  readonly tier: IdleTier;
  gfx: Phaser.GameObjects.Graphics | undefined;
  glow: Phaser.GameObjects.Graphics | undefined;
  tick: number;
  fracTick: number;
  reducedNow: boolean;
  contrastNow: boolean;
  nRows: number;
  usedParts: number;
  usedSegs: number;
  nRing: number;
  nCrack: number;
  nPuff: number;
  sRing: number;
  sCrack: number;
  sPuff: number;
  sDenied: number;
  frozenSeen: number;
  slowSeen: number;
  lockedLeft: number;
  slowLeft: number;
}

export function resetCcPaint(s: CcPaint): void {
  s.tracker.reset();
  s.ringBorn.fill(-1e9);
  s.puffBorn.fill(-1e9);
  s.wallPrev.fill(0);
  s.ringSeq.fill(0);
  s.crackSeq.fill(0);
}

export function onStatus(s: CcPaint, st: RenderStatus): void {
  const read = s.read;
  if (st.id === STATUS_FREEZE) {
    s.frozenSeen = 1;
    s.lockedLeft = Math.max(s.lockedLeft, st.expireTick - s.tick);
  } else if (st.id === STATUS_ICED) read.icedLeft = Math.max(read.icedLeft, st.expireTick - s.tick, 1);
  else if (st.id === STATUS_DOWNED) read.downedLeft = Math.max(read.downedLeft, st.expireTick - s.tick, 1);
  else if (st.id === STATUS_SILENCED) read.silencedLeft = Math.max(read.silencedLeft, st.expireTick - s.tick, 1);
  else if (st.id === STATUS_DAZED) read.dazedLeft = Math.max(read.dazedLeft, st.expireTick - s.tick, 1);
  else if (st.id === STATUS_SLOW || st.id === STATUS_TIDE) {
    s.slowSeen = 1;
    s.slowLeft = Math.max(s.slowLeft, st.expireTick - s.tick);
  }
}

export function onMelee(s: CcPaint, p: RenderProjectile): void {
  if (p.team === 0 || p.team === 1) s.meleeLive[p.team] = 1;
}

export function onTeam(s: CcPaint, c: RenderCharacter): void {
  if ((c.flags & BENCHED_OR_DEAD) !== 0 || (c.team !== 0 && c.team !== 1)) return;
  s.teamX[c.team] = c.x + c.w / 2;
  s.teamSeen[c.team] = 1;
}

function imageAt(s: CcPaint, n: number, frame: string): Phaser.GameObjects.Image {
  let im = s.imgs[n];
  if (!im) {
    im = s.arena.add.image(0, 0, ATLAS_KEY, frame);
    s.imgs.push(im);
  }
  if (im.frame.name !== frame) im.setFrame(frame);
  return im;
}

function lineStroke(g: Phaser.GameObjects.Graphics, w: number, color: number, a: number, x1: number, y1: number, x2: number, y2: number): void {
  g.lineStyle(w, color, a).lineBetween(x1, y1, x2, y2);
}

export function drawLines(s: CcPaint, g: Phaser.GameObjects.Graphics, add: Phaser.GameObjects.Graphics, n: number): void {
  const lines = s.out.lines;
  for (let i = 0; i < n; i++) {
    if (s.usedSegs >= MAX_CC_SEGS_TOTAL) return;
    const o = i * CC_LINE_STRIDE;
    const a = lines[o + 4] ?? 0;
    if (a <= 0.01) continue;
    const kind = lines[o + 5] ?? 0;
    const x1 = lines[o] ?? 0;
    const y1 = lines[o + 1] ?? 0;
    const x2 = lines[o + 2] ?? 0;
    const y2 = lines[o + 3] ?? 0;
    s.usedSegs++;
    if (kind === CcLineKind.gyre) {
      if (s.contrastNow) lineStroke(g, 5, 0x000000, 0.5 * a, x1, y1, x2, y2);
      else lineStroke(add, 11, CC_GYRE_COLOR, a * 0.28, x1, y1, x2, y2);
      lineStroke(g, 3, CC_GYRE_COLOR, Math.min(0.95, a * 1.2), x1, y1, x2, y2);
    } else if (kind === CcLineKind.strand) {
      lineStroke(g, 6, MUCK_UNDER, a * 0.6, x1, y1, x2, y2);
      lineStroke(g, 3, STRAND_COLOR, a, x1, y1, x2, y2);
    } else {
      if (s.contrastNow) lineStroke(g, 4, 0x000000, 0.45 * a, x1, y1, x2, y2);
      lineStroke(g, 2.5, SCUFF_COLOR, a, x1, y1, x2, y2);
    }
  }
}

/** Fractured lines over the body when a Classic freeze lets go: six jagged rays that fade. Not a flash: a fade only. */
export function drawCrack(s: CcPaint, g: Phaser.GameObjects.Graphics, add: Phaser.GameObjects.Graphics, u: number, salt: number): void {
  const box = s.box;
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h * 0.5;
  const a = 0.85 * (1 - u);
  const grow = s.reducedNow ? 1 : 0.55 + 0.45 * Math.min(1, u * 2.5);
  for (let r = 0; r < CRACK_RAYS && s.usedSegs + 2 <= MAX_CC_SEGS_TOTAL; r++) {
    const dx = RAY_X[r] ?? 0;
    const dy = RAY_Y[r] ?? 0;
    const len = box.h * 0.5 * (RAY_LEN[r] ?? 0.7) * grow;
    const mx = cx + dx * len * 0.5 + (hash01(r, salt) - 0.5) * box.w * 0.1;
    const my = cy + dy * len * 0.5;
    const ex = cx + dx * len;
    const ey = cy + dy * len;
    lineStroke(g, 4, 0x0c1014, a * 0.7, cx, cy, mx, my);
    lineStroke(g, 4, 0x0c1014, a * 0.7, mx, my, ex, ey);
    lineStroke(g, 1.6, CC_LOOKS.locked.color, a, cx, cy, mx, my);
    lineStroke(g, 1.6, CC_LOOKS.locked.color, a, mx, my, ex, ey);
    if (!s.contrastNow) lineStroke(add, 7, CC_LOOKS.locked.color, a * 0.25, cx, cy, ex, ey);
    s.usedSegs += 2;
  }
}

export function drawRing(s: CcPaint, g: Phaser.GameObjects.Graphics, add: Phaser.GameObjects.Graphics, age: number): void {
  const box = s.box;
  const u = Math.min(1, age / RING_TICKS);
  const grow = s.reducedNow ? 0.6 : 0.35 + 0.65 * u;
  const fade = s.reducedNow ? 1 - Math.min(1, age / 6) : 1 - u;
  if (fade <= 0.02) return;
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h * 0.55;
  const w = box.w * 1.5 * grow;
  const h = box.h * 0.7 * grow;
  if (s.contrastNow) {
    g.lineStyle(5, 0x000000, 0.5 * fade).strokeEllipse(cx, cy, w, h, 24);
  } else {
    add.lineStyle(9, RING_COLOR, 0.3 * fade).strokeEllipse(cx, cy, w, h, 24);
  }
  g.lineStyle(2.5, RING_COLOR, 0.85 * fade).strokeEllipse(cx, cy, w, h, 24);
  s.nRing++;
}

export function drawPuff(s: CcPaint, slot: number, age: number, depth: number): void {
  const u = Math.min(1, age / PUFF_TICKS);
  const fade = (s.reducedNow ? 1 - Math.min(1, age / 6) : 1 - u) * 0.7;
  if (fade <= 0.02 || s.usedParts + 2 > MAX_CC_PARTS_TOTAL) return;
  for (let i = 0; i < 2; i++) {
    const im = imageAt(s, s.usedParts++, 'puff');
    const sc = (s.reducedNow ? 30 : 22 + 26 * u) * (i ? 0.7 : 1) / CELL;
    im.setVisible(true).setPosition((s.puffX[slot] ?? 0) + (i ? -(s.puffDir[slot] ?? 1) * 6 : 0), (s.puffY[slot] ?? 0) - (s.reducedNow ? 0 : u * 12 * (i + 1)))
      .setScale(sc, sc * 0.8).setRotation(i * 0.9).setAlpha(fade * (i ? 0.7 : 1)).setTint(PUFF_COLOR).setBlendMode(0);
    if (im.depth !== depth) im.setDepth(depth);
  }
  s.nPuff++;
}

/** Draws the first `n` look parts as pooled images; returns how many sit behind / in front of the hero. */
function drawParts(s: CcPaint, n: number): { back: number; front: number } {
  let back = 0;
  let front = 0;
  for (let i = 0; i < n && s.usedParts < MAX_CC_PARTS_TOTAL; i++) {
    const p = s.out.parts[i];
    if (!p || p.alpha <= 0.01) continue;
    if (p.behind) back++;
    else if (p.front) front++;
    const im = imageAt(s, s.usedParts++, p.frame);
    const sc = (p.size * SIZE_BOOST) / CELL;
    im.setVisible(true).setPosition(p.x, p.y).setScale(sc, sc).setRotation(p.rot).setAlpha(Math.min(1, p.alpha)).setTint(p.color)
      .setBlendMode(GLOW_FRAMES[p.frame] && !s.contrastNow ? ADD : 0);
    const d = p.behind ? BEHIND_DEPTH : p.front ? FRONT_DEPTH : BACK_DEPTH;
    if (im.depth !== d) im.setDepth(d);
  }
  return { back, front };
}

/** Reads the hero's statuses and arcade state into `read`, then advances the tracker. */
function readHero(s: CcPaint, c: RenderCharacter, slot: number, foe: number): CcState {
  const { read, view } = s;
  const ar = view.arcade();
  s.frozenSeen = 0;
  s.slowSeen = 0;
  s.lockedLeft = 0;
  s.slowLeft = 0;
  read.icedLeft = read.downedLeft = read.silencedLeft = read.dazedLeft = 0;
  view.forEachStatus(c.id, (st) => { onStatus(s, st); });
  read.stunLeft = ar ? ar.stunLeft(c.id) : 0;
  read.rootLeft = ar ? ar.rootLeft(c.id) : 0;
  read.rootImmuneLeft = ar ? ar.rootImmuneLeft(c.id) : 0;
  read.mireLeft = ar ? ar.mireLeft(c.id) : 0;
  read.kbSpeed = ar ? ar.kbSpeed(c.id) : 0;
  const vines = (c.flags & EntityFlag.frozen) !== 0 && (s.meleeLive[c.team & 1] ?? 0) === 0;
  read.locked = s.frozenSeen === 1 || vines;
  read.lockedLeft = s.frozenSeen === 1 ? s.lockedLeft : 0;
  read.slowed = s.slowSeen === 1;
  read.slowLeft = s.slowLeft;
  read.awaySide = s.teamSeen[foe] === 1 ? ((s.teamX[foe] ?? 0) < c.x + c.w / 2 ? 1 : -1) : 1;
  return s.tracker.update(slot, s.tick, read);
}

/** One-shot cues, each once per release or edge (a frame drawn twice for one tick does not repeat them). */
function latchCues(s: CcPaint, c: RenderCharacter, slot: number, foe: number, st: CcState): void {
  const { box, tick } = s;
  if (st.releaseFresh && st.releaseSeq !== s.ringSeq[slot]) {
    s.ringSeq[slot] = st.releaseSeq;
    if (st.breakout) {
      if (s.gate.allow(c.id, tick)) {
        s.ringBorn[slot] = tick;
        s.sRing++;
      } else s.sDenied++;
    }
    if (st.release === 'crack') {
      s.crackSeq[slot] = st.releaseSeq;
      s.sCrack++;
    }
  }
  const bounced = s.view.arcade()?.wallBounced(c.id) === true ? 1 : 0;
  if (bounced === 1 && s.wallPrev[slot] === 0) {
    s.puffBorn[slot] = tick;
    s.puffDir[slot] = (s.teamX[foe] ?? 0) < c.x + c.w / 2 ? -1 : 1;
    s.puffX[slot] = s.puffDir[slot] === 1 ? box.x + box.w : box.x;
    s.puffY[slot] = box.y + box.h * 0.8;
    s.sPuff++;
  }
  s.wallPrev[slot] = bounced;
}

export function visitHero(s: CcPaint, c: RenderCharacter, alpha: () => number, pos: () => number): void {
  const { arena, tracker, out, box, view } = s;
  const slot = c.id & (SLOTS - 1);
  if ((c.flags & BENCHED_OR_DEAD) !== 0) {
    if (tracker.state(slot).kind !== 'none' || tracker.state(slot).release !== 'none') tracker.reset(slot);
    return;
  }
  const a = alpha();
  const p = pos();
  const x = c.px + (c.x - c.px) * p;
  const y = c.py + (c.y - c.py) * p;
  const ar = view.arcade();
  visualBox(x, y, c.w, c.h, ar ? arcadeHeroScale(c.h) : 1, box, ar ? arcadePlayfield().w : undefined);
  const foe = 1 - (c.team & 1);
  const st = readHero(s, c, slot, foe);
  latchCues(s, c, slot, foe, st);

  const salt = c.id * 977;
  const g = (s.gfx ??= arena.add.graphics().setDepth(CC_DEPTH));
  const add = (s.glow ??= arena.add.graphics().setDepth(CC_DEPTH).setBlendMode(ADD));
  let n = 0;
  const reduced = s.reducedNow;
  const age = reduced ? 0 : st.age + a;
  if (st.kind !== 'none') n = ccParts(st.kind, box, age, st.left, reduced, s.tier, salt, out);
  else {
    out.nParts = 0;
    out.nSegs = 0;
  }
  if (st.release !== 'none') n = ccReleaseParts(st.release, box, st.releaseAge + (reduced ? 0 : a), reduced, s.tier, salt, out);
  const { back, front } = drawParts(s, n);
  const before = s.usedSegs;
  drawLines(s, g, add, out.nSegs);
  const segs = s.usedSegs - before;

  if (st.release === 'crack' && s.crackSeq[slot] === st.releaseSeq) {
    const len = releaseTicks('crack', reduced);
    const ra = st.releaseAge + (reduced ? 0 : a);
    if (ra >= 0 && ra < len) {
      drawCrack(s, g, add, ra / len, salt);
      s.nCrack++;
    }
  }
  const rAge = s.fracTick - (s.ringBorn[slot] ?? -1e9);
  if (rAge >= 0 && rAge < RING_TICKS) drawRing(s, g, add, rAge);
  const pAge = s.fracTick - (s.puffBorn[slot] ?? -1e9);
  if (pAge >= 0 && pAge < PUFF_TICKS) drawPuff(s, slot, pAge, FRONT_DEPTH);

  if (st.kind !== 'none' || st.release !== 'none') {
    const row = (s.rows[s.nRows] ??= { id: 0, kind: 'none', release: 'none', parts: 0, segs: 0, age: 0, back: 0, front: 0 });
    s.nRows++;
    row.back = back;
    row.front = front;
    row.id = c.id;
    row.kind = st.kind;
    row.release = releaseTicks(st.release, reduced) > st.releaseAge ? st.release : 'none';
    row.parts = n;
    row.segs = segs;
    row.age = Math.round(st.age * 10) / 10;
  }
}
