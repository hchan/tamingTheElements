import type Phaser from 'phaser';
import { BLEND_ADD } from '../fx/blend';
import { ELEMENT_COLORS } from '../fx/element-colors';
import { impactFade, trailFade } from '../fx/fire-blast-fade';
import { ensureMoteTexture } from './backdrop';
import { MOTE_KEY } from './texture-keys';
import { ELEMENT_FX, FX_ELEMENTS, GlowMode, fade, ghostRecede, glowLook, lcg, spread, unit, vfxAnchor } from './pose-vfx-math';

/**
 * Ability VFX of the pose layer (WP-ability-vfx, FUN-DESIGN 3), Arcade only and view only: a per-element charge glow with
 * converging motes while a super (or Charge) winds up, a short release flare at every cast, element-shaped projectile
 * trails, a distinct impact burst per element and a ring plus radial burst when a super's charge completes. Everything
 * comes from events and the render view the pose layer already reads; one fixed pool of additive mote Images (created on
 * first use, reused, never allocated per frame) and one glow Image per character slot. Reduced motion: no particles, no
 * trails, and each effect shrinks to one static glow that fades in about 150 ms.
 */

const PARTS = 80;
const SLOTS = 64;
const DEPTH = 8;
const SIZE = 1.4;
const GLOW_SCALE = 3.2;
const RELEASE_MS = 150;
const REDUCED_MS = 150;
const GATHER_MS = 55;
const GATHER_R = 36;
const GATHER_LIFE = 280;
const RING_R = 24;
const AFTER = 6;
const AFTER_MS = 150;
const AFTER_ALPHA = 0.4;
const DUST_COUNT = 5;

export class PoseVfx {
  private readonly imgs: (Phaser.GameObjects.Image | undefined)[] = new Array<undefined>(PARTS).fill(undefined);
  private readonly on = new Uint8Array(PARTS);
  private readonly px = new Float64Array(PARTS);
  private readonly py = new Float64Array(PARTS);
  private readonly vx = new Float64Array(PARTS);
  private readonly vy = new Float64Array(PARTS);
  private readonly gr = new Float64Array(PARTS);
  private readonly age = new Float64Array(PARTS);
  private readonly life = new Float64Array(PARTS);
  private readonly s0 = new Float64Array(PARTS);
  private readonly s1 = new Float64Array(PARTS);
  private readonly a0 = new Float64Array(PARTS);
  private next = 0;
  private readonly anc = { x: 0, y: 0 };
  private rng = 0x2545f491;
  private readonly dir = { x: 0, y: 0 };
  private readonly look = { scale: 1, alpha: 1 };
  private readonly key: string;
  // Per character slot: anchor and element, the glow state, and per projectile slot the trail carry.
  private readonly cx = new Float64Array(SLOTS);
  private readonly cy = new Float64Array(SLOTS);
  private readonly el = new Uint8Array(SLOTS);
  private readonly gMode = new Uint8Array(SLOTS);
  private readonly gAge = new Float64Array(SLOTS);
  private readonly gMs = new Float64Array(SLOTS);
  private readonly gSuper = new Uint8Array(SLOTS);
  private readonly gAcc = new Float64Array(SLOTS);
  private readonly gImg: (Phaser.GameObjects.Image | undefined)[] = new Array<undefined>(SLOTS).fill(undefined);
  private readonly tx = new Float64Array(SLOTS);
  private readonly ty = new Float64Array(SLOTS);
  private readonly carry = new Float64Array(SLOTS);
  // Lunge afterimages: a small pool of copies of the caster's drawn Image that fade out.
  private readonly aImgs: (Phaser.GameObjects.Image | undefined)[] = new Array<undefined>(AFTER).fill(undefined);
  private readonly aAge = new Float64Array(AFTER);
  private readonly aOn = new Uint8Array(AFTER);
  // Start state of each ghost: top-left, scale and drawn size, so frame() can shrink it about its feet (bottom centre).
  private readonly aX = new Float64Array(AFTER);
  private readonly aY = new Float64Array(AFTER);
  private readonly aSx = new Float64Array(AFTER);
  private readonly aSy = new Float64Array(AFTER);
  private readonly aW = new Float64Array(AFTER);
  private readonly aH = new Float64Array(AFTER);
  private readonly recede = { scale: 1, dy: 0 };
  private aNext = 0;

  constructor(private readonly scene: Phaser.Scene) {
    ensureMoteTexture(scene);
    this.key = MOTE_KEY;
  }

  /** Motes or glows currently showing (test probe). */
  get live(): number {
    let n = 0;
    for (let i = 0; i < PARTS; i++) n += this.on[i] ?? 0;
    for (let i = 0; i < SLOTS; i++) n += (this.gMode[i] ?? 0) === GlowMode.none ? 0 : 1;
    for (let i = 0; i < AFTER; i++) n += this.aOn[i] ?? 0;
    return n;
  }

  /** Character `slot`'s drawn (visual) box and its element index, refreshed every frame; effects hang on the box centre. */
  anchor(slot: number, left: number, top: number, w: number, h: number, element: number): void {
    vfxAnchor(left, top, w, h, this.anc);
    this.cx[slot] = this.anc.x;
    this.cy[slot] = this.anc.y;
    this.el[slot] = element;
  }

  /** A wind-up: a swelling glow that, for a super, ends in a ring and a radial burst. */
  charge(slot: number, ms: number, isSuper: boolean): void {
    this.gMode[slot] = GlowMode.charge;
    this.gAge[slot] = 0;
    this.gMs[slot] = ms;
    this.gSuper[slot] = isSuper ? 1 : 0;
    this.gAcc[slot] = 0;
  }

  /** Ends a super's wind-up glow with no ring or burst (the super was not cast). */
  stopSuper(slot: number): void {
    if (this.gMode[slot] !== GlowMode.charge || this.gSuper[slot] !== 1) return;
    this.gMode[slot] = GlowMode.none;
    this.gImg[slot]?.setVisible(false);
  }

  /** The release flare at a cast (does not interrupt a charge in progress). */
  release(slot: number): void {
    if (this.gMode[slot] === GlowMode.charge) return;
    this.gMode[slot] = GlowMode.release;
    this.gAge[slot] = 0;
    this.gMs[slot] = RELEASE_MS;
    this.gSuper[slot] = 0;
  }

  /** One projectile frame at (x, y): drops a puff each `trailGap` px travelled (`fresh`: first frame of this projectile). */
  trail(slot: number, x: number, y: number, element: number, fresh: boolean, reduced: boolean, strength = 1): void {
    if (fresh) this.carry[slot] = 0;
    else if (!reduced) {
      const fx = ELEMENT_FX[FX_ELEMENTS[element] ?? 'void'];
      const d = Math.hypot(x - (this.tx[slot] ?? x), y - (this.ty[slot] ?? y));
      const c = (this.carry[slot] ?? 0) + d;
      if (c >= fx.trailGap) {
        this.carry[slot] = c - fx.trailGap;
        const f = trailFade(strength);
        this.spawn(x, y, 0, fx.trailVy, 0, fx.trailMs, fx.trailS0 * f.size, fx.trailS1 * f.size, 0.55 * f.alpha, element);
      } else this.carry[slot] = c;
    }
    this.tx[slot] = x;
    this.ty[slot] = y;
  }

  /** The element's impact burst at (x, y); reduced: one static flash. */
  impact(x: number, y: number, element: number, reduced: boolean, strength = 1): void {
    const f = impactFade(strength);
    if (reduced) this.spawn(x, y, 0, 0, 0, REDUCED_MS, 1.6 * f.size, 1.6 * f.size, 0.7 * f.alpha, element);
    else this.burst(x, y, element, f.count, f.size, f.alpha);
  }

  /** A dust puff at the feet point (x, y) when a lunge starts or stops; nothing under reduced motion. */
  dust(x: number, y: number, element: number, reduced: boolean): void {
    if (reduced) return;
    for (let k = 0; k < DUST_COUNT; k++) {
      this.draw();
      this.spawn(x + this.dir.x * 6, y, this.dir.x * 34, -Math.abs(this.dir.y) * 20 - 6, 30, 260 * (0.8 + 0.4 * this.rand()), 0.8, 1.7, 0.35, element);
    }
  }

  /** A fading copy of `src` (the caster's Image as just drawn): one lunge afterimage; nothing under reduced motion. */
  afterimage(src: Phaser.GameObjects.Image, element: number, reduced: boolean): void {
    if (reduced) return;
    let i = -1;
    for (let k = 0; k < AFTER; k++) {
      const j = (this.aNext + k) % AFTER;
      if (this.aOn[j] !== 1) {
        i = j;
        break;
      }
    }
    if (i < 0) return;
    this.aNext = (i + 1) % AFTER;
    this.aImgs[i] ??= this.scene.add.image(0, 0, '__DEFAULT');
    this.aOn[i] = 1;
    this.aAge[i] = 0;
    this.aX[i] = src.x;
    this.aY[i] = src.y;
    this.aSx[i] = src.scaleX;
    this.aSy[i] = src.scaleY;
    this.aW[i] = src.displayWidth;
    this.aH[i] = src.displayHeight;
    this.aImgs[i]?.setTexture(src.texture.key, src.frame.name).setOrigin(0, 0).setFlipX(src.flipX).setScale(src.scaleX, src.scaleY).setRotation(src.rotation)
      .setPosition(src.x, src.y).setTint(ELEMENT_COLORS[FX_ELEMENTS[element] ?? 'void']).setDepth(src.depth - 0.1).setAlpha(AFTER_ALPHA).setVisible(true);
  }

  /** Advances every effect by `dt` ms of wall time; `drawn` holds 1 for each slot the last frame showed on stage. */
  frame(dt: number, reduced: boolean, drawn?: Uint8Array): void {
    for (let i = 0; i < AFTER; i++) {
      if (this.aOn[i] !== 1) continue;
      const age = (this.aAge[i] ?? 0) + dt;
      this.aAge[i] = age;
      if (age >= AFTER_MS) {
        this.aOn[i] = 0;
        this.aImgs[i]?.setVisible(false);
      } else {
        ghostRecede(age / AFTER_MS, this.recede);
        const k = this.recede.scale;
        // Origin is the top-left, so scaling about the feet moves the corner by the lost half width and full height.
        this.aImgs[i]?.setScale((this.aSx[i] ?? 1) * k, (this.aSy[i] ?? 1) * k)
          .setPosition((this.aX[i] ?? 0) + (this.aW[i] ?? 0) * 0.5 * (1 - k), (this.aY[i] ?? 0) + (this.aH[i] ?? 0) * (1 - k) + this.recede.dy)
          .setAlpha(AFTER_ALPHA * (1 - age / AFTER_MS));
      }
    }
    for (let i = 0; i < SLOTS; i++) {
      if ((this.gMode[i] ?? 0) !== GlowMode.none) this.glow(i, dt, reduced, drawn === undefined || drawn[i] === 1);
    }
    for (let i = 0; i < PARTS; i++) {
      if (this.on[i] !== 1) continue;
      const img = this.imgs[i];
      const age = (this.age[i] ?? 0) + dt;
      const t = age / (this.life[i] || 1);
      if (!img || t >= 1) {
        this.on[i] = 0;
        img?.setVisible(false);
        continue;
      }
      const s = dt / 1000;
      this.age[i] = age;
      this.vy[i] = (this.vy[i] ?? 0) + (this.gr[i] ?? 0) * s;
      this.px[i] = (this.px[i] ?? 0) + (this.vx[i] ?? 0) * s;
      this.py[i] = (this.py[i] ?? 0) + (this.vy[i] ?? 0) * s;
      const a = this.s0[i] ?? 1;
      img.setPosition(this.px[i] ?? 0, this.py[i] ?? 0).setScale((a + ((this.s1[i] ?? a) - a) * t) * SIZE).setAlpha((this.a0[i] ?? 1) * fade(t));
    }
  }

  private glow(i: number, dt: number, reduced: boolean, onStage: boolean): void {
    const mode = this.gMode[i] ?? 0;
    const ms = reduced ? REDUCED_MS : (this.gMs[i] ?? 1);
    const age = (this.gAge[i] ?? 0) + dt;
    this.gAge[i] = age;
    // A hero the last frame did not show (it has only just tagged in) has no box yet, or an old one: age the glow, paint nothing.
    if (!onStage) {
      if (age >= ms) this.gMode[i] = GlowMode.none;
      this.gImg[i]?.setVisible(false);
      return;
    }
    const element = this.el[i] ?? 0;
    const x = this.cx[i] ?? 0;
    const y = this.cy[i] ?? 0;
    if (age >= ms) {
      this.gMode[i] = GlowMode.none;
      this.gImg[i]?.setVisible(false);
      if (!reduced && mode === GlowMode.charge && this.gSuper[i] === 1) {
        this.spawn(x, y, 0, 0, 0, 320, 1, 9, 0.6, element);
        this.burst(x, y, element, 1.8, 1.5);
      }
      return;
    }
    let img = this.gImg[i];
    if (!img) {
      img = this.scene.add.image(0, 0, this.key).setBlendMode(BLEND_ADD).setDepth(DEPTH - 1);
      this.gImg[i] = img;
    }
    // Reduced motion shows every glow as a brief release-style fade, whatever started it.
    glowLook(reduced ? GlowMode.release : mode, age / ms, reduced, this.look);
    img.setVisible(true).setTint(ELEMENT_COLORS[FX_ELEMENTS[element] ?? 'void']).setPosition(x, y).setScale(this.look.scale * GLOW_SCALE).setAlpha(this.look.alpha);
    if (!reduced && mode === GlowMode.charge && this.gSuper[i] === 1) {
      this.gAcc[i] = (this.gAcc[i] ?? 0) + dt;
      while ((this.gAcc[i] ?? 0) >= GATHER_MS) {
        this.gAcc[i] = (this.gAcc[i] ?? 0) - GATHER_MS;
        this.draw();
        const k = (GATHER_R * 1000) / GATHER_LIFE;
        this.spawn(x + this.dir.x * GATHER_R, y + this.dir.y * GATHER_R, -this.dir.x * k, -this.dir.y * k, 0, GATHER_LIFE, 0.5, 0.9, 0.8, element);
      }
    }
  }

  /** `count x mul` motes in the element's burst shape; `size` scales them. */
  private burst(x: number, y: number, element: number, mul: number, size: number, alpha = 1): void {
    const fx = ELEMENT_FX[FX_ELEMENTS[element] ?? 'void'];
    const n = Math.round(fx.count * mul);
    for (let k = 0; k < n; k++) {
      this.draw();
      const inward = fx.speed < 0;
      const sp = fx.speed * (0.7 + 0.6 * this.rand());
      const ox = inward ? this.dir.x * RING_R : 0;
      const oy = inward ? this.dir.y * RING_R : 0;
      this.spawn(x + ox, y + oy, this.dir.x * sp, this.dir.y * sp + fx.bias, fx.gravity, fx.ms * (0.8 + 0.4 * this.rand()), fx.s0 * size, fx.s1 * size, 0.9 * alpha, element);
    }
  }

  private rand(): number {
    this.rng = lcg(this.rng);
    return unit(this.rng);
  }

  /** Draws a fresh direction into `dir`. */
  private draw(): void {
    spread(this.rand(), this.rand(), this.dir);
  }

  private spawn(x: number, y: number, vx: number, vy: number, g: number, life: number, s0: number, s1: number, a0: number, element: number): void {
    let i = -1;
    for (let k = 0; k < PARTS; k++) {
      const j = (this.next + k) % PARTS;
      if (this.on[j] !== 1) {
        i = j;
        break;
      }
    }
    if (i < 0) return;
    this.next = (i + 1) % PARTS;
    this.imgs[i] ??= this.scene.add.image(0, 0, this.key).setBlendMode(BLEND_ADD).setDepth(DEPTH);
    this.on[i] = 1;
    this.px[i] = x;
    this.py[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.gr[i] = g;
    this.age[i] = 0;
    this.life[i] = life;
    this.s0[i] = s0;
    this.s1[i] = s1;
    this.a0[i] = a0;
    this.imgs[i]?.setVisible(true).setTint(ELEMENT_COLORS[FX_ELEMENTS[element] ?? 'void']).setPosition(x, y).setScale(s0 * SIZE).setAlpha(a0);
  }

  destroy(): void {
    for (const i of this.imgs) i?.destroy();
    for (const i of this.gImg) i?.destroy();
    for (const i of this.aImgs) i?.destroy();
    this.aOn.fill(0);
    this.on.fill(0);
    this.gMode.fill(0);
  }
}
