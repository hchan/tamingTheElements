import type Phaser from 'phaser';
import { bodyAnchor, fitToBox, visualBox } from '../views/hero-scale';
import { arcadeBodyScale } from '../views/display-scale';
import { LOGICAL_HEIGHT } from '../boot/viewport';
import { EntityFlag, arcadePlayfield, GUARD_MAX, type RenderCharacter, type RenderProjectile, type RenderView } from '@core/index';
import type { DefenceTrail } from './defence-trail';
import { hidesSporeSprite } from './spore-specks';
import { drawFrost, drawRope } from './defence-rope';
import { ropeGrow, ropePulse } from './rope-arcs';
import {
  AFTERIMAGE_ALPHA, AFTERIMAGE_GAP, BREAK_COLOR, FLASH_TICKS, GUARD_COLOR, GUARD_LOW_PM, RING_TICKS, SPARK_TICKS,
  ghostAlpha, guardFill, progress, ringRadius,
} from './defence-fx';

/**
 * Pools, locator and per-frame painters of the defence view (split out of defence-view.ts, no behaviour change): the typed-array
 * spark and ring pools, the entity locator, the dash afterimage slots and the guard shield and bar.
 */

type Gfx = Phaser.GameObjects.Graphics;
export const BENCHED_OR_DEAD = EntityFlag.benched | EntityFlag.dead;
export const HIDDEN = Number.NEGATIVE_INFINITY;
const BAR_W = 64;
const BAR_H = 7;
/** Strides: sparks x, y, dx, dy, from, ticks, color, shard (1); rings x, y, size, from, ticks, color, reduced, flash; dashes id, from, until, colour. */
const SP = 8;
const RG = 8;
export const DS = 4;
export const RING_POOL = 8;
export const DASH_POOL = 2;

/** An entity's centre, half size and top (`pt`), as the locator fills it. */
interface Spot { x: number; y: number; size: number; top: number }

/** Finds a live entity's drawn spot this tick: `at` fills `pt`, `teamOf` reads a fighter's team (-1 when gone). */
export function createLocator(view: RenderView): { pt: Spot; at: (id: number) => boolean; teamOf: (id: number) => number } {
  const pt: Spot = { x: 0, y: 0, size: 0, top: 0 };
  let seek = -1;
  let found = 0;
  // The sim position, not the sprite's: the sprite is only placed on the next render (several ticks later when stepped).
  const findBox = (e: RenderCharacter | RenderProjectile): void => {
    if (e.id !== seek || ('flags' in e && (e.flags & BENCHED_OR_DEAD) !== 0)) return;
    found++;
    // Fighters: the drawn body (Arcade draws heroes bigger than their sim box, scaled about the feet; the same as event-fx headTop).
    if ('flags' in e) {
      bodyAnchor(e.x, e.y, e.w, e.h, view.arcade() ? arcadeBodyScale(e.sprite, e.h) : 1, pt, view.arcade() ? arcadePlayfield().w : undefined);
      return;
    }
    pt.x = e.x + e.w / 2;
    pt.y = e.y + e.h / 2;
    pt.size = Math.max(e.w, e.h) / 2;
    pt.top = pt.y - pt.size;
  };
  let teamSeek = -1;
  let teamFound = -1;
  const findTeam = (c: RenderCharacter): void => {
    if (c.id === teamSeek) teamFound = c.team;
  };
  return {
    pt,
    at: (id) => {
      seek = id;
      found = 0;
      view.forEachCharacter(findBox);
      if (found === 0) view.forEachProjectile(findBox);
      return found > 0;
    },
    teamOf: (id) => {
      teamSeek = id;
      teamFound = -1;
      view.forEachCharacter(findTeam);
      return teamFound;
    },
  };
}

/** Sparks in flight: `live` slots first, swapped down when done. */
export class SparkPool {
  private readonly data: Float64Array;
  live = 0;
  constructor(private readonly cap: number) {
    this.data = new Float64Array(cap * SP);
  }

  spawn(pt: Spot, count: number, color: number, ticks: number, flat: boolean, clock: number): void {
    const shard = ticks > SPARK_TICKS;
    const reach = pt.size * (shard ? 1.3 : 0.8);
    for (let i = 0; i < count && this.live < this.cap; i++) {
      const a = ((i + 0.5) / count) * 2 * Math.PI + (i % 2) * 0.35;
      const o = this.live++ * SP;
      this.data[o] = pt.x;
      this.data[o + 1] = pt.y;
      this.data[o + 2] = flat ? 0 : Math.cos(a) * reach;
      this.data[o + 3] = flat ? 0 : Math.sin(a) * reach;
      this.data[o + 4] = clock;
      this.data[o + 5] = ticks;
      this.data[o + 6] = color;
      this.data[o + 7] = shard ? 1 : 0;
    }
  }

  draw(over: Gfx, clock: number): void {
    const sparks = this.data;
    for (let i = this.live - 1; i >= 0; i--) {
      const o = i * SP;
      const p = progress(clock, sparks[o + 4] ?? 0, sparks[o + 5] ?? 1);
      if (p >= 1) {
        this.live--;
        sparks.copyWithin(o, this.live * SP, this.live * SP + SP);
        continue;
      }
      const dx = sparks[o + 2] ?? 0;
      const dy = sparks[o + 3] ?? 0;
      const still = dx === 0 && dy === 0;
      const k = 0.25 + 0.75 * p;
      const x = (sparks[o] ?? 0) + dx * k;
      const y = (sparks[o + 1] ?? 0) + dy * k;
      over.fillStyle(sparks[o + 6] ?? 0, still ? 1 : 1 - p);
      if (still) over.fillCircle(x, y, 8);
      else if (sparks[o + 7] === 1) over.fillTriangle(x, y - 6, x + 5, y + 4, x - 5, y + 4);
      else over.fillCircle(x, y, 3);
    }
  }
}

/** Rings and flashes: the oldest gives way when the pool is full. */
export class RingPool {
  private readonly data = new Float64Array(RING_POOL * RG);
  live = 0;

  add(pt: Spot, color: number, flat: boolean, flash: boolean, clock: number): void {
    const rings = this.data;
    let slot = this.live;
    if (slot >= RING_POOL) {
      // Full: the oldest gives way.
      slot = 0;
      for (let i = 1; i < RING_POOL; i++) if ((rings[i * RG + 3] ?? 0) < (rings[slot * RG + 3] ?? 0)) slot = i;
    } else this.live++;
    const o = slot * RG;
    rings[o] = pt.x;
    rings[o + 1] = pt.y;
    rings[o + 2] = pt.size;
    rings[o + 3] = clock;
    rings[o + 4] = flash ? FLASH_TICKS : RING_TICKS;
    rings[o + 5] = color;
    rings[o + 6] = flat ? 1 : 0;
    rings[o + 7] = flash ? 1 : 0;
  }

  draw(over: Gfx, clock: number, dim: (clock: number) => number): void {
    const rings = this.data;
    for (let i = this.live - 1; i >= 0; i--) {
      const o = i * RG;
      const p = progress(clock, rings[o + 3] ?? 0, rings[o + 4] ?? 1);
      if (p >= 1) {
        this.live--;
        rings.copyWithin(o, this.live * RG, this.live * RG + RG);
        continue;
      }
      const x = rings[o] ?? 0;
      const y = rings[o + 1] ?? 0;
      const size = rings[o + 2] ?? 0;
      const color = rings[o + 5] ?? 0;
      if (rings[o + 7] === 1) over.fillStyle(color, 0.8 * (1 - p) * dim(clock)).fillCircle(x, y, size);
      else {
        const flat = rings[o + 6] === 1;
        over.lineStyle(flat ? 4 : 5, color, (flat ? 1 : 1 - p) * dim(clock)).strokeCircle(x, y, ringRadius(p, size, flat));
      }
    }
  }
}

/** The dash slots (id, from, until, colour) and their afterimage Images (newest first per slot). */
export class DashGhosts {
  readonly slots = new Float64Array(DASH_POOL * DS).fill(-1);
  readonly images: Phaser.GameObjects.Image[] = [];
  constructor(private readonly scene: Phaser.Scene, private readonly depth: number) {
    for (let i = 0; i < DASH_POOL; i++) this.slots[i * DS + 2] = HIDDEN;
  }

  /** The afterimage `k` of `slot`, made on first use. */
  image(slot: number, k: number): Phaser.GameObjects.Image {
    const i = slot * AFTERIMAGE_ALPHA.length + k;
    let g = this.images[i];
    if (!g) {
      g = this.scene.add.image(0, 0, '__DEFAULT').setOrigin(0, 0).setDepth(this.depth).setVisible(false);
      this.images[i] = g;
    }
    return g;
  }

  /** Starts a dash for `id`: the same fighter's slot, else a free one, else the one that ends first. */
  start(id: number, from: number, until: number, color: number): void {
    const d = this.slots;
    let slot = 0;
    for (let i = 0; i < DASH_POOL; i++) {
      if (d[i * DS] === id) {
        slot = i;
        break;
      }
      if ((d[i * DS + 2] ?? 0) < (d[slot * DS + 2] ?? 0)) slot = i;
    }
    const o = slot * DS;
    d[o] = id;
    d[o + 1] = from;
    d[o + 2] = until;
    d[o + 3] = color;
    for (let k = 0; k < AFTERIMAGE_ALPHA.length; k++) this.image(slot, k).setVisible(false);
  }

  /**
   * On a sampling tick of a dash, the newest afterimage takes the dasher's pose (its sim position this tick, its sprite's
   * frame); the older ones move down a place and the oldest image is reused.
   */
  sample(c: RenderCharacter, tick: number, view: RenderView, src0: (id: number) => Phaser.GameObjects.Image | undefined): void {
    const d = this.slots;
    for (let slot = 0; slot < DASH_POOL; slot++) {
      const o = slot * DS;
      if (d[o] !== c.id || tick > (d[o + 2] ?? 0) || (tick - (d[o + 1] ?? 0)) % AFTERIMAGE_GAP !== 0) continue;
      const src = src0(c.id);
      if (!src?.visible) continue;
      const vb = visualBox(c.x, c.y, c.w, c.h, view.arcade() ? arcadeBodyScale(c.sprite, c.h) : 1, { x: 0, y: 0, w: 0, h: 0 }, view.arcade() ? arcadePlayfield().w : undefined);
      const n = AFTERIMAGE_ALPHA.length;
      const oldest = this.image(slot, n - 1);
      for (let k = n - 1; k > 0; k--) this.images[slot * n + k] = this.image(slot, k - 1);
      this.images[slot * n] = oldest;
      oldest
        .setTexture(src.texture.key, src.frame.name)
        .setFlipX(src.flipX)
        .setTint(d[o + 3] ?? GUARD_COLOR)
        .setVisible(true);
      // A big-frame (portrait rig) sheet: its box, not the whole frame, lands on the visual box.
      fitToBox(oldest, vb.x, vb.y, vb.w, vb.h);
    }
  }

  /** Fades the visible afterimages for `clock`; returns how many are still drawn. */
  draw(clock: number): number {
    let n = 0;
    for (let i = 0; i < DASH_POOL; i++) {
      const until = this.slots[i * DS + 2] ?? HIDDEN;
      for (let k = 0; k < AFTERIMAGE_ALPHA.length; k++) {
        const g = this.images[i * AFTERIMAGE_ALPHA.length + k];
        if (!g?.visible) continue;
        const a = ghostAlpha(k, clock, until);
        g.setAlpha(a);
        if (a <= 0) g.setVisible(false);
        else n++;
      }
    }
    return n;
  }
}

/** One projectile's trail dots under the fighters (the team's element colour with a white core); returns the dots drawn. */
export function drawTrailDots(under: Gfx, trails: DefenceTrail, p: RenderProjectile, color: number, tick: number): number {
  if (!trails.live(p.id, tick) || hidesSporeSprite(p.sprite, false)) return 0;
  const r = Math.max(6, ((p.drawW ?? p.w) + (p.drawH ?? p.h)) / 4 + 2); // the eastward size: a diagonal shot's square box would swell the dots
  let n = 0;
  trails.forEachDot(p.id, (x, y, j) => {
    const a = AFTERIMAGE_ALPHA[j - 1] ?? 0;
    // The team's element colour with a white core, so the dots read on light and dark arenas alike.
    under.fillStyle(color, a).fillCircle(x, y, r * (1 - 0.15 * j));
    under.fillStyle(0xffffff, a).fillCircle(x, y, r * (1 - 0.15 * j) * 0.45);
    n++;
  });
  return n;
}

/** The guard shield (a bubble with a white rim: a shape cue, not only a colour) round a fighter at `cx`, `by`, `w` x `h`. */
export function drawShield(over: Gfx, cx: number, by: number, w: number, h: number, highContrast: boolean): void {
  const r = Math.max(w, h) * 0.62;
  over.fillStyle(GUARD_COLOR, 0.22).fillCircle(cx, by + h / 2, r);
  over.lineStyle(highContrast ? 5 : 3, 0xffffff, highContrast ? 1 : 0.85).strokeCircle(cx, by + h / 2, r);
}

/** The guard bar under a fighter, with quarter notches (it reads by its length and pattern, not only its colour). */
export function drawGuardBar(over: Gfx, cx: number, by: number, h: number, meter: number): void {
  const x = cx - BAR_W / 2;
  const y = Math.min(by + h + 4, LOGICAL_HEIGHT - BAR_H - 2);
  over.fillStyle(0x000000, 0.7).fillRect(x - 2, y - 2, BAR_W + 4, BAR_H + 4);
  over.fillStyle(meter <= (GUARD_MAX * GUARD_LOW_PM) / 1000 ? BREAK_COLOR : GUARD_COLOR, 1).fillRect(x, y, guardFill(meter, GUARD_MAX, BAR_W), BAR_H);
  over.lineStyle(1, 0x000000, 0.9);
  for (let q = 1; q < 4; q++) over.lineBetween(x + (q * BAR_W) / 4, y, x + (q * BAR_W) / 4, y + BAR_H);
}

/** The per-frame counters behind the test probe. */
export interface Drawn { ghosts: number; trails: number; shields: number; roots: number; bars: number[]; nBars: number; projectiles: number; rootBack: number; rootFront: number; frosts: number }

/** Zeroes the counters the fighter pass refills (ghosts and projectiles are set by their own passes). */
export function resetDrawn(d: Drawn): void {
  d.trails = 0;
  d.shields = 0;
  d.roots = 0;
  d.rootBack = 0;
  d.rootFront = 0;
  d.frosts = 0;
  d.nBars = 0;
}

/** The guard cues of one fighter box: the shield while guarding, then the bar (unless the meter is full and it is not guarding), counted in `d`. */
export function drawGuardCues(over: Gfx, ar: { guarding(id: number): boolean; guard(id: number): number }, id: number, cx: number, by: number, w: number, h: number, highContrast: boolean, d: Drawn): void {
  const guarding = ar.guarding(id);
  if (guarding) {
    drawShield(over, cx, by, w, h, highContrast);
    d.shields++;
  }
  const meter = ar.guard(id);
  if (!guarding && meter >= GUARD_MAX) return;
  drawGuardBar(over, cx, by, h, meter);
  if (d.nBars < 2) d.bars[d.nBars] = meter;
  d.nBars++;
}

/**
 * A rooted fighter's Snag rope (far half behind, near half over), growing from the tick it was first seen rooted; a `frozen`
 * one (a Freeze) has still frost at the feet instead. A free fighter clears its slot.
 */
export function drawRoot(ropeBack: Gfx, over: Gfx, since: Float64Array, slot: number, rooted: boolean, tick: number, box: { cx: number; by: number; w: number; h: number }, reduced: boolean, highContrast: boolean, d: Drawn, frozen: boolean = false): void {
  if (!rooted || frozen) {
    since[slot] = -1;
    if (!rooted) return;
    drawFrost(ropeBack, over, box.cx, box.by, box.w, box.h, highContrast);
    d.frosts++;
    return;
  }
  if ((since[slot] ?? -1) < 0) since[slot] = tick;
  const age = tick - (since[slot] ?? tick);
  const segs = drawRope(ropeBack, over, box.cx, box.by, box.w, box.h, ropeGrow(age, reduced), highContrast, ropePulse(age, reduced));
  d.rootBack += segs;
  d.rootFront += segs;
  d.roots++;
}

/** The probe's read-out of the counters (bars capped at two). */
export function drawnBars(d: Drawn): number[] {
  return d.bars.slice(0, Math.min(2, d.nBars));
}
