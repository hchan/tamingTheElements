import { SERIF_FONT } from './fx-font';
import type Phaser from 'phaser';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, resolutionOf } from '../boot/viewport';
import type { ChromaticSplit } from './chromatic-filter-impl';
import { CUTIN_DEPTH } from './cutin-gate';
import { KO_SPLIT_MS, KO_WASH_MS, POP_MS, POP_POOL, popMerges, popNear, popStaggerY, SUPER_NUMBER_COLOR, SUPER_NUMBER_MERGE_MS, SUPER_NUMBER_MERGE_PX, SUPER_NUMBER_POOL, koSplitAmount, koWashStrength, popFrame, ringFrame, superFlashAlpha, superNumberFrame, superNumberSize } from './hit-feel';

/** Pieces of the shock layer (shock-view.ts): pooled item types, per-frame steppers and the number/pop spawn helpers. */

export interface ColorMatrixFilter {
  active: boolean;
  colorMatrix: { reset(): unknown; saturate(value: number, multiply?: boolean): unknown };
}

export interface Ring {
  x: number;
  y: number;
  color: number;
  weight: number;
  age: number;
}
export interface Num {
  text: Phaser.GameObjects.Text;
  x: number;
  y: number;
  size: number;
  amount: number;
  /** The fighter who was hit; only their numbers add up. */
  owner?: number;
  fraction: number;
  age: number;
  reduced: boolean;
  live: boolean;
  /** Drawn below the magic orbs (orb-clear.ts). */
  under?: boolean;
  /** Offset from its spot (`x`, `y`, which merging goes by) that keeps it a digit clear of another gold number. */
  dx?: number;
  dy?: number;
}
export interface Pop {
  text: Phaser.GameObjects.Text;
  x: number;
  y: number;
  amount: number;
  /** The fighter who was hit; only their numbers add up. */
  owner?: number;
  size: number;
  age: number;
  live: boolean;
  /** Drawn below the magic orbs (orb-clear.ts). */
  under?: boolean;
}
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** Ring cursor for a pool: the next slot to recycle once the pool is full. */
export interface Cursor {
  next: number;
}

/** A pop's y: it floats up as it ages. */
export const popY = (p: Pop): number => p.y - 14 * Math.min(1, p.age / 120) - 26 * (p.age / POP_MS);

/** Fills `out` with the world rect of every visible pop and gold number (reusing its entries) and trims it to that count. */
export function collectRects(pops: readonly Pop[], nums: readonly Num[], out: Rect[]): void {
  let k = 0;
  const add = (t: Phaser.GameObjects.Text): void => {
    if (!t.visible || t.alpha <= 0.05) return;
    const r = out[k] ?? { x: 0, y: 0, w: 0, h: 0 };
    out[k++] = r;
    r.x = t.x - t.displayWidth * t.originX;
    r.y = t.y - t.displayHeight * t.originY;
    r.w = t.displayWidth;
    r.h = t.displayHeight;
  };
  for (const p of pops) if (p.live) add(p.text);
  for (const n of nums) if (n.live) add(n.text);
  out.length = k;
}

/** Advances the KO wash by `delta`; returns the new age (-1 once it ends). */
export function stepWash(filter: ColorMatrixFilter, age: number, delta: number): number {
  const next = age + delta;
  const s = next >= KO_WASH_MS ? 0 : koWashStrength(next, false);
  if (s <= 0) {
    filter.active = false;
    return -1;
  }
  filter.colorMatrix.reset();
  filter.colorMatrix.saturate(-s);
  return next;
}

/** Takes the KO wash and split off now. */
export function clearWash(filter: ColorMatrixFilter | undefined, split: ChromaticSplit | undefined): void {
  if (filter) filter.active = false;
  if (!split) return;
  split.amount = 0;
  split.active = false;
}

/** Advances the chromatic split by `delta`; returns the new age (-1 once it ends). */
export function stepSplit(split: ChromaticSplit, age: number, delta: number): number {
  const next = age + delta;
  const a = next >= KO_SPLIT_MS ? 0 : koSplitAmount(next, false);
  split.amount = a;
  if (a <= 0) {
    split.active = false;
    return -1;
  }
  return next;
}

/** Ages every ring by `delta`, drops the finished ones and redraws the rest: a pale halo, a warm core and a bright element line. */
export function drawRings(gfx: Phaser.GameObjects.Graphics, rings: Ring[], delta: number): void {
  gfx.clear();
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i];
    if (!r) continue;
    r.age += delta;
    const f = ringFrame(r.age, r.weight);
    if (!f) {
      rings.splice(i, 1);
      continue;
    }
    gfx.lineStyle(f.width * 3, r.color, f.alpha * 0.3).strokeCircle(r.x, r.y, f.radius);
    gfx.lineStyle(f.width * 1.4, 0xe8dcc4, f.alpha * 0.45).strokeCircle(r.x, r.y, f.radius);
    gfx.lineStyle(Math.max(1, f.width * 0.7), r.color, f.alpha).strokeCircle(r.x, r.y, f.radius);
  }
}

/** Ages the gold numbers by `delta`; returns whether any is still live. */
export function stepNums(nums: readonly Num[], delta: number): boolean {
  let live = false;
  for (const n of nums) {
    if (!n.live) continue;
    n.age += delta;
    const f = superNumberFrame(n.age, n.reduced);
    if (!f) {
      n.live = false;
      n.text.setVisible(false);
      continue;
    }
    live = true;
    n.text.setPosition(n.x + (n.dx ?? 0), n.y + (n.dy ?? 0) - f.rise).setScale(f.scale).setAlpha(f.alpha);
  }
  return live;
}

/** Ages the damage pops by `delta`, fading each by `cutFade`; returns whether any is still live. */
export function stepPops(pops: readonly Pop[], delta: number, cutFade: (p: Pop) => number): boolean {
  let live = false;
  for (const p of pops) {
    if (!p.live) continue;
    p.age += delta;
    const f = popFrame(p.age);
    if (!f) {
      p.live = false;
      p.text.setVisible(false);
      continue;
    }
    live = true;
    p.text.setPosition(p.x, popY(p)).setScale(f.scale).setAlpha(f.alpha * cutFade(p));
  }
  return live;
}

/** The gold Super number's depth: over the super close-up (and a tide crest on it), so the hit reads as it lands; under the chain banner. */
const SUPER_NUMBER_DEPTH = CUTIN_DEPTH + 0.5;

const numberText = (scene: Phaser.Scene, color: string, thickness: number): Phaser.GameObjects.Text =>
  scene.add
    .text(0, 0, '', { fontFamily: SERIF_FONT, fontStyle: 'bold', color, stroke: '#0a0806', strokeThickness: thickness, resolution: resolutionOf(scene) })
    .setOrigin(0.5)
    .setDepth(13);

/** One number per spot and fighter (r19): a multi-hit super or a KO landing on top of a young number merges into it (amounts add) instead of stacking a ghost. Returns whether it merged. */
export function mergeSuper(nums: readonly Num[], x: number, y: number, amount: number, fraction: number, owner?: number): boolean {
  const young = nums.find((m) => m.live && m.owner === owner && m.age < SUPER_NUMBER_MERGE_MS && Math.abs(m.x - x) < SUPER_NUMBER_MERGE_PX && Math.abs(m.y - y) < SUPER_NUMBER_MERGE_PX);
  if (!young) return false;
  young.amount += amount;
  young.fraction += fraction;
  young.size = superNumberSize(young.fraction);
  young.text.setText(String(Math.round(young.amount))).setFontSize(young.size);
  return true;
}

/** Takes (or recycles) a gold number slot and starts it, `space` then placing it; returns false when there is no slot. */
export function startSuper(scene: Phaser.Scene, nums: Num[], cur: Cursor, x: number, y: number, amount: number, fraction: number, reduced: boolean, space?: (n: Num) => void, owner?: number): boolean {
  let n = nums[cur.next];
  if (!n && nums.length < SUPER_NUMBER_POOL) {
    n = { text: numberText(scene, SUPER_NUMBER_COLOR, 8).setDepth(SUPER_NUMBER_DEPTH), x: 0, y: 0, size: 0, amount: 0, fraction: 0, age: 0, reduced, live: false };
    nums.push(n);
  }
  n ??= nums[cur.next % Math.max(1, nums.length)];
  cur.next = (cur.next + 1) % SUPER_NUMBER_POOL;
  if (!n) return false;
  n.amount = amount;
  n.owner = owner;
  n.fraction = fraction;
  n.size = superNumberSize(fraction);
  n.x = x;
  n.y = y;
  n.age = 0;
  n.reduced = reduced;
  n.live = true;
  n.under = false;
  n.dx = 0;
  n.dy = 0;
  n.text.setText(String(Math.round(amount))).setFontSize(n.size).setVisible(true);
  space?.(n);
  return true;
}

/** A second hit on the same spot a beat later grows the one number instead of printing over it (QA r39). Returns whether it merged. */
export function mergePop(pops: readonly Pop[], x: number, y: number, amount: number, size: number, owner?: number): boolean {
  const young = pops.find((m) => m.live && m.owner === owner && popMerges(m.age, m.x - x, m.y - y));
  if (!young) return false;
  young.amount += amount;
  young.size = Math.min(76, Math.max(young.size, size) + 4);
  young.age = Math.min(young.age, 40);
  young.text.setText(String(Math.max(1, Math.round(young.amount)))).setFontSize(young.size);
  return true;
}

/** Takes (or recycles) a damage pop slot and starts it; returns false when there is no slot. */
export function startPop(scene: Phaser.Scene, pops: Pop[], cur: Cursor, x: number, y: number, amount: number, size: number, owner?: number): boolean {
  let p = pops[cur.next];
  if (!p && pops.length < POP_POOL) {
    p = { text: numberText(scene, '#ffffff', 7), x: 0, y: 0, amount: 0, size: 0, age: 0, live: false };
    pops.push(p);
  }
  p ??= pops[cur.next % Math.max(1, pops.length)];
  cur.next = (cur.next + 1) % POP_POOL;
  if (!p) return false;
  // A pop past the merge window but near a live one starts higher, so the two never print over each other (QA r39).
  let near = 0;
  for (const m of pops) if (m !== p && m.live && popNear(m.x - x, m.y - y)) near++;
  p.x = x;
  p.y = y + popStaggerY(near);
  p.amount = amount;
  p.owner = owner;
  p.size = size;
  p.age = 0;
  p.live = true;
  p.under = false;
  p.text.setText(String(Math.max(1, Math.round(amount)))).setFontSize(size).setVisible(true);
  return true;
}

/** Advances the super flash by `delta`; returns the new age (-1 once it ends). */
export function stepFlash(rect: Phaser.GameObjects.Rectangle | undefined, age: number, delta: number): number {
  const next = age + delta;
  const a = superFlashAlpha(next);
  rect?.setAlpha(a).setVisible(a > 0);
  return a <= 0 ? -1 : next;
}

/** Shows (creating on first use) the pale full-screen flash at its first frame. */
export function showFlash(scene: Phaser.Scene, rect: Phaser.GameObjects.Rectangle | undefined): Phaser.GameObjects.Rectangle {
  const r = rect ?? scene.add.rectangle(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2, 8000, 8000, 0xfff0d0).setScrollFactor(0).setDepth(12);
  return r.setAlpha(superFlashAlpha(0)).setVisible(true);
}

/** Lazily builds the chromatic split (its module pulls in Phaser itself, which unit tests must not evaluate); undefined when `alive()` turned false meanwhile or the import failed. */
export function loadSplit(scene: Phaser.Scene, alive: () => boolean): Promise<ChromaticSplit | undefined> {
  return import('./chromatic-filter-impl').then((m) => (alive() ? m.addChromaticSplit(scene) : undefined), () => undefined);
}
