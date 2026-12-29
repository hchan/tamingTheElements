import type Phaser from 'phaser';
import { EntityFlag, arcadePlayfield, type RenderCharacter, type RenderProjectile, type RenderStatus, type RenderView } from '@core/index';
import { visualBox, type Box } from '../views/hero-scale';
import { arcadeBodyScale } from '../views/display-scale';
import {
  MAX_CC_PARTS_TOTAL, ccParts, ccReleaseParts, releaseTicks,
  type CcKindOrNone, type CcOut, type CcRead, type CcRelease, type CcState, type CcTracker,
} from './cc-fx';
import type { FlashGate } from './flash-gate';
import { mute } from './grim-fx';
import { RING_TICKS, drawCrack, drawLines, drawRing } from './cc-view-line-painters';
import { axisContact, hitWall } from './cc-wall-contact';
import { ATLAS_KEY, CELL } from './cc-view-atlas';
import type { IdleTier } from './idle-aura';

/** Per-status painters for the crowd-control overlay (split from cc-view.ts, pure move; mountCcView owns lifecycle and the frame loop). */
export const CC_DEPTH = 6.25;
const BACK_DEPTH = CC_DEPTH - 0.01;
const FRONT_DEPTH = CC_DEPTH + 0.01;
/** Far half of an orbit: behind the hero (0), over the hero's shadow and aura. */
const BEHIND_DEPTH = -0.2;
const ADD = 1; // Phaser.BlendModes.ADD
export const BENCHED_OR_DEAD = EntityFlag.benched | EntityFlag.dead;
export const SLOTS = 64;
const STATUS_FREEZE = 5;
const STATUS_SLOW = 6;
const STATUS_TIDE = 9;
const [STATUS_DAZED, STATUS_ICED, STATUS_DOWNED, STATUS_SILENCED] = [10, 11, 12, 13];

/** Parts are sized for a faint accent; the real 160 px hero wants a lift. */
const SIZE_BOOST = 1.7;
const PUFF_TICKS = 14;
const GLOW_FRAMES: Readonly<Record<string, boolean>> = {};
/** Pale dust and darker grit: the soft `puff` gradient was too faint to see over a stone hero. */
export const PUFF_COLOR = mute(0xe8dcbc);
export const GRIT_COLOR = mute(0x6b5a44);
/** Wall-dust pieces as shares of the cloud's size: [out from the wall, along the wall, width, grit chip]. */
const PUFF_LOBES: readonly (readonly [number, number, number, boolean])[] = [
  [0.34, 0.02, 0.82, false], [0.25, -0.34, 0.6, false], [0.24, 0.34, 0.58, false], [0.66, 0.14, 0.56, false],
  [0.18, -0.6, 0.42, false], [0.6, -0.26, 0.5, false], [0.19, 0.58, 0.44, false],
  [1.0, -0.46, 0.36, true], [0.94, 0.42, 0.3, true], [0.6, -0.72, 0.26, true],
];
/** Drawn radius of a mote in its cell: a piece this share of its width from the wall touches it. */
const MOTE_RIM = 13 / CELL;
/** The drawn box where the hero touched the wall (scratch: the frame's own box is interpolated, short of the wall). */
const CONTACT: Box = { x: 0, y: 0, w: 0, h: 0 };

export { drawCrack, drawLines, drawRing };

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
  /** The top (-1) or bottom (1) wall of a puff, 0 for neither. */
  readonly puffRise: Int8Array;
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

export function drawPuff(s: CcPaint, slot: number, age: number, depth: number): void {
  const u = Math.min(1, age / PUFF_TICKS);
  const fade = s.reducedNow ? 1 - Math.min(1, age / 6) : 1 - u * u;
  if (fade <= 0.02 || s.usedParts + PUFF_LOBES.length > MAX_CC_PARTS_TOTAL) return;
  const size = s.reducedNow ? 84 : 70 + 34 * u;
  const dir = s.puffDir[slot] ?? 0;
  const rise = s.puffRise[slot] ?? 0;
  const drift = s.reducedNow ? 0 : u;
  for (let i = 0; i < PUFF_LOBES.length; i++) {
    const [out, along, share, grit] = PUFF_LOBES[i] ?? [0, 0, 1, false];
    const im = imageAt(s, s.usedParts++, grit ? 'chip' : 'mote');
    const sc = size * share / CELL;
    // The cloud spreads along the wall, past the hero's outline; the grit flies out of it. A wall is the edge of the play
    // area (screen edge, health rows, action bar), so every piece stays on the play side of it, the nearest ones touching it.
    const away = Math.max(out + (grit ? drift * 0.3 : 0), share * MOTE_RIM) * size;
    const x = (s.puffX[slot] ?? 0) + (dir === 0 ? along * size : -dir * away);
    // Off a side wall the dust rises; off the ceiling or floor it drifts away from that wall.
    const y = (s.puffY[slot] ?? 0) + (dir === 0 ? -rise * (away + drift * 12) : along * size - drift * 12);
    im.setVisible(true).setPosition(x, y).setScale(sc, sc).setRotation(grit ? i + drift * 2 : 0).setAlpha(grit ? fade : fade * 0.82).setTint(grit ? GRIT_COLOR : PUFF_COLOR).setBlendMode(0);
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
  read.dx = c.x - c.px;
  read.dy = c.y - c.py;
  const vines = (c.flags & EntityFlag.frozen) !== 0 && (s.meleeLive[c.team & 1] ?? 0) === 0;
  read.locked = s.frozenSeen === 1 || vines;
  read.lockedLeft = s.frozenSeen === 1 ? s.lockedLeft : 0;
  read.slowed = s.slowSeen === 1;
  read.slowLeft = s.slowLeft;
  read.awaySide = s.teamSeen[foe] === 1 ? ((s.teamX[foe] ?? 0) < c.x + c.w / 2 ? 1 : -1) : 1;
  return s.tracker.update(slot, s.tick, read);
}

/** Starts the dust puff on the edge (or corner) of the hero that touches the wall it bounced off; none if it touched none. */
function latchPuff(s: CcPaint, c: RenderCharacter, slot: number): void {
  const ar = s.view.arcade();
  if (!ar) return;
  const pf = arcadePlayfield();
  const hit = s.read.stunLeft > 0 || ar.guarding(c.id);
  const ax = axisContact(c.x - pf.x, pf.x + pf.w - c.x - c.w, c.x - c.px, hit);
  const ay = axisContact(c.y - pf.y, pf.y + pf.h - c.y - c.h, c.y - c.py, hit);
  const wx = hitWall(ax, ay);
  const wy = hitWall(ay, ax);
  if (wx === 0 && wy === 0) return;
  const b = visualBox(c.x, c.y, c.w, c.h, arcadeBodyScale(c.sprite, c.h), CONTACT, pf.w);
  s.puffBorn[slot] = s.tick;
  s.puffDir[slot] = wx;
  s.puffRise[slot] = wy;
  s.puffX[slot] = b.x + (b.w * (1 + wx)) / 2;
  s.puffY[slot] = b.y + b.h * (wy === 0 ? 0.8 : (1 + wy) / 2);
  s.sPuff++;
}

/** One-shot cues, each once per release or edge (a frame drawn twice for one tick does not repeat them). */
function latchCues(s: CcPaint, c: RenderCharacter, slot: number, st: CcState): void {
  const { tick } = s;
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
  if (bounced === 1 && s.wallPrev[slot] === 0) latchPuff(s, c, slot);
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
  visualBox(x, y, c.w, c.h, ar ? arcadeBodyScale(c.sprite, c.h) : 1, box, ar ? arcadePlayfield().w : undefined);
  const foe = 1 - (c.team & 1);
  const st = readHero(s, c, slot, foe);
  latchCues(s, c, slot, st);

  const salt = c.id * 977;
  const g = (s.gfx ??= arena.add.graphics().setDepth(CC_DEPTH));
  const add = (s.glow ??= arena.add.graphics().setDepth(CC_DEPTH).setBlendMode(ADD));
  let n = 0;
  const reduced = s.reducedNow;
  const age = reduced ? 0 : st.age + a;
  if (st.kind !== 'none') n = ccParts(st.kind, box, age, st.left, reduced, s.tier, salt, out, st.side, st.lift);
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
