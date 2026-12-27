import type Phaser from 'phaser';
import { SimEventKind, SuperShape, arcadePlayfield, superOf, type RenderCharacter, type RenderView, type SimEvent } from '@core/index';
import { onWithdrawn } from '../net/withdrawn';
import { CUTIN_DEPTH, CUTIN_MS } from './cutin-gate';
import { ELEMENT_COLORS } from './element-colors';
import { TIDE_FOLLOW_TICKS, createSuperAreas, type SuperArea } from './super-area';
import { createSuperAreaArt, type SuperAreaArt } from './super-area-art';
import { QUAKE_PX, STRIP_WIDE, VORTEX_FRAMES, VORTEX_PX } from './super-area-paint';
import { TICK_MS } from './super-cinematic';
import { drawCrest } from './tide-crest';

/**
 * Draws the box a live super damages with: the beam band, the vortex, the quake ground and the tidal wave. Without it the
 * cut-in ends and the damage comes from nothing. Painted textures (`super-area-art.ts`) on pooled tile sprites, clipped to
 * the playfield, with a thin uneven rim at the box edge; a plain fill stands in when the art is not loaded. Behind the
 * fighters, so both stay readable. Reduced motion holds it still. The defence view mounts and feeds it. The textures the
 * match's heroes can need are painted ahead, a slice a frame, so a first cast does not stall the fight.
 *
 * The tidal wave is the exception to "behind the fighters": it often lands while the cut-in still covers the fight, so
 * until it hits, the wall and its crest (`tide-crest.ts`) are drawn over the cut-in. From the hit on the wall is under the
 * fighters and the damage numbers again, and the spent wave rolls on, fading.
 */

/** Over the trails and afterimages, under the fighters (0); the rim sits just above the paint. */
const DEPTH = -0.15;
const RIM_DEPTH = -0.14;
/** A tide still on its way while the cut-in is up. */
const OVER_CUTIN = CUTIN_DEPTH + 0.1;
const CUTIN_TICKS = CUTIN_MS / TICK_MS;
/** Crest opacity over the cut-in once the hit's damage number is up. */
const STRUCK_CREST = 0.45;
/** Px at the caster's end of a beam over which it fades in, and how faint it starts. */
const HEAD = 72;
const HEAD_ALPHA = 0.1;
/** Screen px a tick the beam, its bright wisps and the tide's churn run. */
const BEAM_SPEED = 9;
const WISP_SPEED = 17;
const CHURN_SPEED = 3;
/** Game ticks each vortex frame holds. */
const VORTEX_HOLD = 4;
/** Px between the points of the rim and of a plain fill's torn edge, and how far the latter's stray. */
const TOOTH = 40;
const TEAR = 14;
const GRIME = 0x1c1a18;
const BONE = 0xe8e0d0;

export interface SuperAreaPrefs {
  readonly reduceMotion: boolean;
  readonly highContrast: boolean;
}

type Box = { x: number; y: number; w: number; h: number };
type Sprite = Phaser.GameObjects.TileSprite | undefined;
interface Slot {
  body: Sprite;
  wisp: Sprite;
  head: Sprite;
  /** A tide's own rim and crest: it changes depth, the shared rim does not. */
  crest?: Phaser.GameObjects.Graphics | undefined;
}

function mix(a: number, b: number, k: number): number {
  const at = (shift: number): number => Math.round(((a >> shift) & 255) * (1 - k) + ((b >> shift) & 255) * k) << shift;
  return at(16) | at(8) | at(0);
}

/** A repeatable 0..1 for tooth `i` of frame `f` (view only). */
const grain = (i: number, f: number): number => ((Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(f + 1, 0x85ebca6b)) >>> 16) / 65535;

/** A row of jagged teeth along the edge from (x, y) of `length` px, horizontal or vertical, biting inwards by `into`. */
function torn(g: Phaser.GameObjects.Graphics, x: number, y: number, length: number, across: boolean, into: number, frame: number): void {
  for (let at = 0, i = 0; at < length; at += TOOTH, i++) {
    const w = Math.min(TOOTH, length - at);
    const d = into * (4 + TEAR * grain(i, frame));
    if (across) g.fillTriangle(x + at, y, x + at + w, y, x + at + w / 2, y + d);
    else g.fillTriangle(x, y + at, x, y + at + w, x + d, y + at + w / 2);
  }
}

/** The plain fill, for when there is no art to paint with. `at` is the area's box, clipped. */
function plain(g: Phaser.GameObjects.Graphics, a: SuperArea, at: Box, still: boolean): void {
  const color = ELEMENT_COLORS[a.element];
  const body = mix(color, GRIME, 0.4);
  const edge = mix(color, BONE, 0.35);
  const frame = still ? 0 : a.age >> 1;
  const { x, y, w, h } = at;
  if (a.shape === SuperShape.vortex) {
    const r = Math.min(w, h) / 4;
    g.fillStyle(body, 0.34).fillRoundedRect(x, y, w, h, r);
    g.lineStyle(6, edge, 0.7);
    const turn = still ? 0 : a.age * 0.35;
    for (let ring = 1; ring <= 3; ring++) {
      const radius = (Math.min(w, h) / 2) * (ring / 3.2);
      for (let arm = 0; arm < 2; arm++) {
        const from = turn + arm * Math.PI + ring;
        g.beginPath().arc(x + w / 2, y + h / 2, radius, from, from + 2.1).strokePath();
      }
    }
    return;
  }
  g.fillStyle(body, a.shape === SuperShape.quake ? 0.3 : 0.5).fillRect(x, y, w, h);
  g.fillStyle(edge, 0.75);
  const tideAcross = a.shape === SuperShape.tide && (a.dir === 2 || a.dir === 6);
  if (a.shape === SuperShape.quake || (a.shape === SuperShape.beam && (a.dir === 0 || a.dir === 4)) || tideAcross) {
    torn(g, x, y, w, true, 1, frame);
    torn(g, x, y + h, w, true, -1, frame + 1);
  }
  if (a.shape === SuperShape.quake || (a.shape === SuperShape.beam && (a.dir === 2 || a.dir === 6)) || (a.shape === SuperShape.tide && !tideAcross)) {
    torn(g, x, y, h, false, 1, frame + 2);
    torn(g, x + w, y, h, false, -1, frame + 3);
  }
  if (a.shape === SuperShape.beam) {
    g.fillStyle(mix(color, BONE, 0.6), 0.55);
    if (a.dir === 0 || a.dir === 4) g.fillRect(x, y + h * 0.4, w, h * 0.2);
    else g.fillRect(x + w * 0.4, y, w * 0.2, h);
  }
}

/** One rough side of the rim from (x, y), `length` px along x or y, wandering 0..4 px toward `inward`. */
function side(g: Phaser.GameObjects.Graphics, x: number, y: number, length: number, across: boolean, inward: number, seed: number): void {
  g.beginPath();
  const steps = Math.ceil(length / TOOTH);
  for (let i = 0; i <= steps; i++) {
    const along = Math.min(length, i * TOOTH);
    const off = inward * (grain(i, seed) * 5 - 1);
    const px = across ? x + along : x + off;
    const py = across ? y + off : y + along;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.strokePath();
}

/** The box edge, thin, uneven and dark; a side the playfield cuts off is left open. */
function rim(g: Phaser.GameObjects.Graphics, a: SuperArea, at: Box): void {
  g.lineStyle(4, mix(ELEMENT_COLORS[a.element], 0x000000, 0.72), 0.68);
  if (at.y === a.y) side(g, at.x, at.y, at.w, true, 1, 1);
  if (at.y + at.h === a.y + a.h) side(g, at.x, at.y + at.h, at.w, true, -1, 2);
  if (at.x === a.x) side(g, at.x, at.y, at.h, false, 1, 3);
  if (at.x + at.w === a.x + a.w) side(g, at.x + at.w, at.y, at.h, false, -1, 4);
}

/** Puts a tile sprite over `at`, its texture scaled by (sx, sy) and pinned to the area's corner, then shifted by (ox, oy) texels. */
function lay(scene: Phaser.Scene, sprite: Sprite, key: string, a: SuperArea, at: Box, sx: number, sy: number, ox: number, oy: number): Phaser.GameObjects.TileSprite {
  const s = sprite ?? scene.add.tileSprite(0, 0, 1, 1, key).setOrigin(0, 0).setDepth(DEPTH);
  if (s.texture.key !== key) s.setTexture(key);
  s.setPosition(at.x, at.y).setSize(at.w, at.h).setTileScale(sx, sy).setDepth(DEPTH).setAlpha(1);
  s.setTilePosition((at.x - a.x) / sx + ox, (at.y - a.y) / sy + oy).setVisible(true);
  return s;
}

const corner = (dir: number, first: number, second: number): number => (dir === first || dir === second ? HEAD_ALPHA : 1);

/** Cuts `at` into the `len` px at the caster's end (`head`, its start when `atStart`) and the `rest`, writing into both. */
function split(at: Box, across: boolean, atStart: boolean, len: number, head: Box, rest: Box): void {
  head.x = across && !atStart ? at.x + at.w - len : at.x;
  head.y = !across && !atStart ? at.y + at.h - len : at.y;
  head.w = across ? len : at.w;
  head.h = across ? at.h : len;
  rest.x = across && atStart ? at.x + len : at.x;
  rest.y = !across && atStart ? at.y + len : at.y;
  rest.w = across ? at.w - len : at.w;
  rest.h = across ? at.h : at.h - len;
}

/** A beam: the stream and its wisps run away from the caster, fading in over the first `HEAD` px. */
function beam(scene: Phaser.Scene, slot: Slot, a: SuperArea, at: Box, stream: string, bright: string, t: number, rest: Box, head: Box): void {
  const across = a.dir === 0 || a.dir === 4;
  const k = (across ? a.h : a.w) / STRIP_WIDE;
  const len = Math.min(HEAD, (across ? at.w : at.h) / 2);
  // The end the caster is at: left for right-going, right for left-going, bottom for up, top for down.
  const atStart = a.dir === 0 || a.dir === 6;
  // Paint moves away from the caster: a falling tile position moves it toward +x or +y.
  const sign = atStart ? -1 : 1;
  split(at, across, atStart, len, head, rest);
  const run = (sign * t * BEAM_SPEED) / k;
  const fast = (sign * t * WISP_SPEED) / k;
  slot.head = lay(scene, slot.head, stream, a, head, k, k, across ? run : 0, across ? 0 : run);
  // Corners top-left, top-right, bottom-left, bottom-right: the two at the caster's end fade out.
  slot.head.setAlpha(corner(a.dir, 0, 6), corner(a.dir, 4, 6), corner(a.dir, 0, 2), corner(a.dir, 4, 2));
  slot.body = lay(scene, slot.body, stream, a, rest, k, k, across ? run : 0, across ? 0 : run);
  slot.wisp = lay(scene, slot.wisp, bright, a, rest, k, k, across ? fast : 200, across ? 200 : fast);
}

function hide(slot: Slot): void {
  slot.body?.setVisible(false);
  slot.wisp?.setVisible(false);
  slot.head?.setVisible(false);
  slot.crest?.clear();
}

/** Paints one area with its art; false when there is none to paint with. */
function paint(scene: Phaser.Scene, art: SuperAreaArt, slot: Slot, a: SuperArea, at: Box, t: number, rest: Box, head: Box): boolean {
  if (a.shape === SuperShape.beam) {
    const body = art.texture('beam', a.element, a.dir, 0);
    const wisp = art.texture('wisp', a.element, a.dir, 0);
    if (body === undefined || wisp === undefined) return false;
    beam(scene, slot, a, at, body, wisp, t, rest, head);
    return true;
  }
  const kind = a.shape === SuperShape.vortex ? 'vortex' : a.shape === SuperShape.quake ? 'quake' : 'tide';
  const frame = kind === 'vortex' ? Math.floor(t / VORTEX_HOLD) % VORTEX_FRAMES : 0;
  const key = art.texture(kind, a.element, a.dir, frame);
  if (key === undefined) return false;
  hide(slot);
  if (kind === 'tide') {
    const sideways = a.dir === 0 || a.dir === 4;
    const k = (sideways ? a.w : a.h) / STRIP_WIDE;
    const churn = (t * CHURN_SPEED) / k;
    slot.body = lay(scene, slot.body, key, a, at, k, k, sideways ? 0 : churn, sideways ? churn : 0);
  } else {
    const size = kind === 'vortex' ? VORTEX_PX : QUAKE_PX;
    slot.body = lay(scene, slot.body, key, a, at, a.w / size, a.h / size, 0, 0);
  }
  return true;
}

/**
 * A tide over its wall: the rim and crest on the slot's own graphics, the depth of both set by whether the wave is still on
 * its way under the cut-in, and the fade of a spent one. `painted` is false when the plain fill stands in (no rim then).
 */
function surge(scene: Phaser.Scene, slot: Slot, a: SuperArea, at: Box, p: SuperAreaPrefs, painted: boolean): void {
  const g = (slot.crest ??= scene.add.graphics());
  const covered = (a.sinceCast ?? CUTIN_TICKS) < CUTIN_TICKS;
  const ahead = covered && a.struck !== true && a.after === undefined;
  const fade = a.after === undefined ? 1 : Math.max(0, 1 - (a.after / (TIDE_FOLLOW_TICKS + 1)) ** 2);
  g.clear().setDepth(covered ? OVER_CUTIN : RIM_DEPTH);
  if (painted) {
    slot.body?.setDepth(ahead ? OVER_CUTIN : DEPTH).setAlpha(fade);
    if (a.after === undefined) rim(g, a, at);
  }
  const frame = p.reduceMotion ? 0 : (a.age + (a.after ?? 0)) >> 2;
  drawCrest(g, { box: a, at, dir: a.dir, frame, alpha: covered && !ahead ? STRUCK_CREST : fade, highContrast: p.highContrast });
  // The white outline says "this hurts": only while it can.
  if (p.highContrast && a.after === undefined) g.lineStyle(4, 0xffffff, 0.95).strokeRect(at.x, at.y, at.w, at.h);
}

export function mountSuperAreaView(scene: Phaser.Scene, view: RenderView, prefs: () => SuperAreaPrefs): {
  consume(events: readonly SimEvent[]): void;
  frame(): void;
  destroy(): void;
} {
  const areas = createSuperAreas(view);
  const offWithdrawn = onWithdrawn(scene, (gone) => { areas.withdraw(gone); });
  const art = createSuperAreaArt(scene);
  const field = arcadePlayfield();
  const slots: Slot[] = [];
  // Scratch boxes, reused every frame.
  const at: Box = { x: 0, y: 0, w: 0, h: 0 };
  const rest: Box = { x: 0, y: 0, w: 0, h: 0 };
  const head: Box = { x: 0, y: 0, w: 0, h: 0 };
  let g: Phaser.GameObjects.Graphics | undefined;
  /** The part of the area inside the playfield, into `at`; false when none of it is. */
  const clip = (a: SuperArea): boolean => {
    at.x = Math.max(a.x, field.x);
    at.y = Math.max(a.y, field.y);
    at.w = Math.min(a.x + a.w, field.x + field.w) - at.x;
    at.h = Math.min(a.y + a.h, field.y + field.h) - at.y;
    return at.w > 0 && at.h > 0;
  };
  /** Every fighter of the match, benched partners too. */
  const want = (c: RenderCharacter): void => { art.want(superOf(c.sprite).shape, c.element); };
  view.forEachCharacter(want);
  return {
    consume(events): void {
      areas.consume(events);
      if (events.some((e) => e.kind === SimEventKind.roundStarted)) view.forEachCharacter(want);
    },
    frame(): void {
      art.warm();
      const live = areas.areas();
      for (let i = live.length; i < slots.length; i++) hide(slots[i] as Slot);
      if (live.length === 0) {
        g?.clear();
        return;
      }
      g ??= scene.add.graphics().setDepth(RIM_DEPTH);
      g.clear();
      const p = prefs();
      for (let i = 0; i < live.length; i++) {
        const a = live[i] as SuperArea;
        const slot = (slots[i] ??= { body: undefined, wisp: undefined, head: undefined });
        slot.crest?.clear();
        if (!clip(a)) {
          hide(slot);
          continue;
        }
        const painted = paint(scene, art, slot, a, at, p.reduceMotion ? 0 : a.age, rest, head);
        if (!painted) hide(slot);
        if (a.shape === SuperShape.tide) {
          // A spent wave with no art is the crest alone: the plain fill marks a hit area.
          if (!painted && a.after === undefined) plain(g, a, at, p.reduceMotion);
          surge(scene, slot, a, at, p, painted);
          continue;
        }
        if (painted) rim(g, a, at);
        else plain(g, a, at, p.reduceMotion);
        if (p.highContrast) g.lineStyle(4, 0xffffff, 0.95).strokeRect(at.x, at.y, at.w, at.h);
      }
    },
    destroy(): void {
      offWithdrawn();
      for (const slot of slots) {
        slot.body?.destroy();
        slot.wisp?.destroy();
        slot.head?.destroy();
        slot.crest?.destroy();
      }
      slots.length = 0;
      g?.destroy();
      g = undefined;
    },
  };
}
