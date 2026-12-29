import type Phaser from 'phaser';
import { EntityFlag, arcadePlayfield, type Element, type RenderCharacter } from '@core/index';
import { gradedHeroTexture } from '../fx/hero-grade';
import { LUNGE_TICKS, RECOIL_TICKS, lungeOffset, recoilPose } from '../fx/hit-feel';
import { HERO_IMAGE_NAME, boxSpanX, visualBox, wallSettleX, type Box, type SpanX } from './hero-scale';
import { arcadeBodyScale, displayScaleOf } from './display-scale';
import { getPrefs } from '../platform/a11y/prefs';
import { localSideOf } from '../platform/local-side';
import { ghostAlpha, shimmerEndFlash } from './shimmer';
import {
  BEAT_MS, FLASH_FILL_FRAMES, FLASH_TINT_FRAMES, FROZEN_TINT, MAX_BEATS_PER_FRAME,
  JITTER_PX, MAP_SPRITES, MAX_HOLD_FRAMES, TINT_MULTIPLY, ensureFrames, flashWashAlpha,
  frameName, lerp, liftToWhite, placeAura, placeFoeCue, placeGlow, placeShadow, shadowPose, tintStage, type MapSprite, type PlaceParts,
} from './character-view-parts';
export {
  CLASSIC_SPRITE_SCALE, FLASH_FILL_FRAMES, FLASH_TAIL_ALPHA, FLASH_TINT_FRAMES, FLASH_WASH_ALPHA, FROZEN_TINT, GLOW_SPRITES, JITTER_PX, MAP_SPRITES, MAX_HOLD_FRAMES,
  flashWashAlpha, flipForDir, frameName, frameSetFor, framesOf, frozenTintOf, lerp, liftToWhite, tintStage, type FrameSet, type MapSprite, type TintStage,
} from './character-view-parts';
import { floorElementNow, setBrightFloor, setFloorElement } from './floor-state';
export { floorElementNow, setBrightFloor, setFloorElement };

/** One pooled character sprite; `apply` is the only thing that touches Phaser state each frame. */
export class CharacterView {
  readonly image: Phaser.GameObjects.Image;
  /** Attachment images and placement inputs; the placeX helpers live in character-view-parts. */
  private readonly pt: PlaceParts;
  private sprite: MapSprite | undefined;
  /** Element of the character shown (hit colour of its attacks). */
  element: Element = 'void';
  /**
   * The view is the only owner of the tint: the flash counts 60 Hz beats of drawn frames here instead of a wall-clock timer, so
   * it cannot expire between two renders, the frozen tint cannot overwrite it, it holds while the sim is paused and it lasts
   * as long on a 240 Hz screen as on a 60 Hz one.
   */
  private flashLeft = 0;
  private flashTint = 0xffffff;
  /** Beats the flash holds before it starts to age (view-only hit-stop on heavy hits). */
  private holdLeft = 0;
  /** Drawn time not yet counted as a beat, in beats. */
  private beatDebt = 0;
  private tinted = false;
  /** The additive flash copy of the sprite, and the alpha it shows this frame (0 = off). It is synced to `image` just before render. */
  private wash: Phaser.GameObjects.Image | undefined;
  washAlpha = 0;
  private washSync: (() => void) | undefined;
  private jitterUntil = 0;
  private jitterSign = 1;
  /** Hit squash-and-recoil (QA r34): the view tick the hit landed at (-1 none), its strength and push direction. */
  private recoilAt = -1;
  private recoilStrength = 0;
  private recoilDir = 1;
  /** Attacker lunge (QA r39): view tick of the landed blow (-1 none), strength and direction. */
  private lungeAt = -1;
  private lungeStrength = 0;
  private lungeDir = 1;
  private lastTick = 0;
  /** Wraith shimmer: whether the last live apply saw the translucent flag, and the view tick it dropped at (-1 none). */
  private wasGhost = false;
  private ghostEndAt = -1;
  private lastAlpha = 0;

  /** A new round wipes a fade with the hero still on stage: that end is not a shimmer ending. */
  newRound(): void {
    this.wasGhost = false;
    this.ghostEndAt = -1;
  }
  /** True once this frame's recoil has been applied after the pose layer (it must not compound while paused). */
  private recoilDone = false;
  /** Scratch for the drawn body box and its rotated x-span (no per-frame allocation). */
  private readonly vbScratch: Box = { x: 0, y: 0, w: 0, h: 0 };
  private readonly spanScratch: SpanX = { min: 0, max: 0 };
  /** The sim box's x edges this frame (for the wall settle). */
  private simMin = 0;
  private simMax = 0;
  /** The scale `apply` last drew the body at over its sim box, display scale included; the pose layer re-fits each frame to it. */
  drawnScale = 1;

  /**
   * `scale` is the display scale over the sim box (feet-anchored). With `fit` (Arcade) it is instead chosen per body from its box
   * height (`arcadeBodyScale`) so a giant does not fill the screen, and the hero gets a ground shadow.
   */
  constructor(private readonly scene: Phaser.Scene, private readonly scale = 1, private readonly fit = false) {
    this.image = scene.add.image(0, 0, '__DEFAULT').setOrigin(0, 0).setVisible(false);
    // Tagged so the super cut can find every fighter's body on the display list (a plain field: view tests stub the image).
    this.image.name = HERO_IMAGE_NAME;
    this.pt = { scene, image: this.image, fit, foe: false, spriteName: '', shadowX: 0, shadowY: 0, shadowW: 0, shadowA: 0 };
  }

  /** Starts the hit flash: additive wash, then `tint`; `holdFrames` (heavy hits) freezes it on the wash for a few beats. */
  flash(tint: number, holdFrames = 0): void {
    this.flashLeft = FLASH_FILL_FRAMES + FLASH_TINT_FRAMES;
    this.flashTint = tint;
    this.holdLeft = Math.min(MAX_HOLD_FRAMES, Math.max(0, Math.floor(holdFrames)));
  }

  /** Hit-stop jitter while the view tick is below `untilTick`. */
  jitter(untilTick: number): void {
    this.jitterUntil = untilTick;
  }

  /** Step towards a foe (`dirX` -1 or 1) for a blow that landed at view tick `tick`; drawn after the pose layer, see `applyRecoil`. */
  lunge(dirX: number, strength: number, tick: number): void {
    this.lungeAt = tick;
    this.lungeStrength = strength;
    this.lungeDir = dirX;
  }

  /** Squash and shove away from a hit (`dirX` -1 or 1) that landed at view tick `tick`; drawn after the pose layer, see `applyRecoil`. */
  recoil(dirX: number, strength: number, tick: number): void {
    this.recoilAt = tick;
    this.recoilStrength = strength;
    this.recoilDir = dirX;
    this.ensureHook();
  }

  /**
   * The 60 Hz beats this drawn frame covers, from its delta (one without a game clock). Capped, so a very slow frame still
   * leaves the flash on screen for a few drawn frames.
   */
  private beats(): number {
    const delta = (this.scene as { readonly game?: { readonly loop?: { readonly delta?: number } } }).game?.loop?.delta;
    this.beatDebt += (delta ?? BEAT_MS) / BEAT_MS;
    const n = Math.round(this.beatDebt);
    this.beatDebt -= n;
    return Math.min(MAX_BEATS_PER_FRAME, n);
  }

  /**
   * `live` is false while the sim is paused: the flash and jitter then hold their frame. `frozenTint` says whether to draw the
   * ice-blue freeze tint; it defaults to the `frozen` flag, but that flag is also set for a melee caster's ~13 ticks of cast
   * recovery (systems/melee.ts), so the scene passes `frozenTintOf` instead (legacy skipped the colour change there, abilities.js freeze(true)).
   */
  /** Test probe: the body image's drawn x (logical px). */
  get drawnX(): number {
    return this.image.x;
  }

  apply(c: RenderCharacter, tick: number, alpha: number, live = true, frozenTint = (c.flags & EntityFlag.frozen) !== 0, pos = alpha, shift?: { readonly dx: number; readonly dy: number }): void {
    this.element = c.element;
    this.pt.foe = c.team !== localSideOf(this.scene);
    const hidden = (c.flags & (EntityFlag.benched | EntityFlag.dead)) !== 0;
    this.image.setVisible(!hidden);
    if (hidden) {
      this.pt.glow?.setVisible(false);
      this.pt.halo?.setVisible(false);
      this.pt.aura?.setVisible(false);
      this.pt.foeRim?.setVisible(false);
      this.pt.foePip?.setVisible(false);
      this.pt.foeFloor?.setVisible(false);
      this.pt.shadow?.setVisible(false);
      this.flashLeft = 0;
      this.holdLeft = 0;
      this.washAlpha = 0;
      this.wasGhost = false;
      this.ghostEndAt = -1;
      return;
    }
    if (c.sprite !== this.pt.spriteName) {
      const key = `map:${c.sprite}`;
      this.pt.spriteName = c.sprite;
      this.sprite = MAP_SPRITES[c.sprite];
      if (this.sprite) {
        ensureFrames(this.scene, key, this.sprite);
        // The standing frame; the pose layer (views/pose-layer.ts) picks the facing (mirror) and walk frame once loaded.
        this.image.setTexture(gradedHeroTexture(this.scene, key), frameName('right', 0));
      }
    }
    this.lastTick = tick;
    this.lastAlpha = alpha;
    this.recoilDone = false;
    let x = lerp(c.px, c.x, pos);
    let y = lerp(c.py, c.y, pos);
    const beats = live ? this.beats() : 0;
    if (tick < this.jitterUntil) {
      if (beats > 0) this.jitterSign = -this.jitterSign;
      x += JITTER_PX * this.jitterSign;
      y -= JITTER_PX * this.jitterSign;
    }
    const k = this.fit ? arcadeBodyScale(c.sprite, c.h) : this.scale * displayScaleOf(c.sprite);
    this.drawnScale = k;
    const vb = visualBox(x, y, c.w, c.h, k, this.vbScratch, this.fit ? arcadePlayfield().w : undefined);
    // `shift` (throw/pull smoothing, MotionSmoother.shiftFor) moves the drawn body only; attachments, hit boxes and the sim stay put.
    this.simMin = x;
    this.simMax = x + c.w;
    this.image.setPosition(vb.x + (shift?.dx ?? 0), vb.y + (shift?.dy ?? 0));
    this.image.setDisplaySize(vb.w, vb.h);
    const ghost = (c.flags & EntityFlag.translucent) !== 0;
    if (live) {
      if (this.wasGhost && !ghost) this.ghostEndAt = tick;
      this.wasGhost = ghost;
    }
    this.image.setAlpha(ghost ? ghostAlpha(tick, getPrefs().reduceMotion, (c.flags & EntityFlag.frozen) !== 0) : 1);
    const ax = this.fit ? vb.x : x;
    const ay = this.fit ? vb.y : y; // Arcade: attachments follow the drawn body in x and y
    placeGlow(this.pt, c.sprite, ax, ay, c.w * k, c.h * k);
    placeAura(this.pt, ax, ay, c.w * k, c.h * k, (c.flags & EntityFlag.translucent) !== 0);
    placeFoeCue(this.pt, ax, ay, c.w * k, c.h * k, (c.flags & EntityFlag.translucent) !== 0);
    placeShadow(this.pt, this.fit ? vb.x + vb.w / 2 : x + c.w / 2, y + c.h, c.w, k, (c.flags & EntityFlag.translucent) !== 0);
    if (this.fit) this.ensureHook();
    const stage = tintStage(this.flashLeft, frozenTint);
    this.washAlpha = Math.max(flashWashAlpha(this.flashLeft), ghost ? 0 : shimmerEndFlash(this.ghostEndAt < 0 ? -1 : tick - this.ghostEndAt));
    if (this.flashLeft > 0) {
      const held = Math.min(this.holdLeft, beats);
      this.holdLeft -= held;
      this.flashLeft = Math.max(0, this.flashLeft - (beats - held));
    }
    // The flash is light added by a second copy of the sprite (see `syncWash`), never a tint on the sprite itself: the tint
    // shader divides by texel alpha, which on transparent texels gave hard-edged clipped cut-outs (QA r26).
    if (stage === 'frozen') {
      this.tinted = true;
      this.image.setTint(FROZEN_TINT).setTintMode(TINT_MULTIPLY);
    } else if (this.tinted) {
      this.image.clearTint();
      this.tinted = false;
    }
    if (this.washAlpha > 0) this.ensureWash();
  }

  private ensureWash(): void {
    if (this.wash || !this.ensureHook()) return;
    this.wash = this.scene.add.image(0, 0, '__DEFAULT').setVisible(false).setBlendMode(1);
  }

  /** One prerender hook (after the pose layer): the hit recoil, then the flash copy. False in the unit-test fake scene (no events). */
  private ensureHook(): boolean {
    const events = this.scene.events as Phaser.Events.EventEmitter | undefined;
    if (!events) return false;
    if (!this.washSync) {
      this.washSync = (): void => {
        this.applyRecoil();
        this.clampToWorld();
        this.syncWash();
      };
      events.on('prerender', this.washSync);
    }
    return true;
  }

  /**
   * Last step of the frame (Arcade only): slides the drawn body back inside the world when the pose rotation or the
   * recoil/lunge shove pushed its box past a wall. It moves the body only; the attachments never took the shove.
   */
  private clampToWorld(): void {
    const i = this.image;
    if (!this.fit || !i.visible) return;
    const pf = arcadePlayfield();
    const span = boxSpanX(i, i.rotation, this.spanScratch);
    const dx = wallSettleX(span.min, span.max, pf.x, pf.x + pf.w, this.simMin, this.simMax);
    if (dx !== 0) i.x += dx;
  }

  /** Squashes and shoves the drawn sprite about its feet for a few ticks after a hit (the pose layer has already placed it). */
  private applyRecoil(): void {
    const i = this.image;
    if (this.lungeAt >= 0 && !this.recoilDone && i.visible) {
      const la = this.lastTick - this.lungeAt + this.lastAlpha;
      if (la >= LUNGE_TICKS) this.lungeAt = -1;
      else if (this.recoilAt < 0) {
        this.recoilDone = true;
        i.x += lungeOffset(la, this.lungeStrength, this.lungeDir, false);
        return;
      } else i.x += lungeOffset(la, this.lungeStrength, this.lungeDir, false);
    }
    if (this.recoilAt < 0 || this.recoilDone || !i.visible) return;
    const age = this.lastTick - this.recoilAt + this.lastAlpha;
    if (age >= RECOIL_TICKS) {
      this.recoilAt = -1;
      return;
    }
    this.recoilDone = true;
    const p = recoilPose(age, this.recoilStrength, this.recoilDir, false);
    const w = i.displayWidth;
    const h = i.displayHeight;
    const nw = w * p.sx;
    const nh = h * p.sy;
    const cx = i.x + w * (0.5 - i.originX) + p.dx;
    i.setPosition(cx - nw * (0.5 - i.originX), i.y + (h - nh) * (1 - i.originY)).setDisplaySize(nw, nh);
  }

  /** Copies the sprite's final pose (after the pose layer) onto the flash copy, at `washAlpha`. */
  private syncWash(): void {
    const w = this.wash;
    if (!w) return;
    const i = this.image;
    if (this.washAlpha <= 0 || !i.visible) {
      w.setVisible(false);
      return;
    }
    w.setTexture(i.texture.key, i.frame.name)
      .setOrigin(i.originX, i.originY)
      .setPosition(i.x, i.y)
      .setDisplaySize(i.displayWidth, i.displayHeight)
      .setAngle(i.angle)
      .setFlipX(i.flipX)
      .setDepth(i.depth + 0.05)
      .setTint(liftToWhite(this.flashTint))
      .setAlpha(this.washAlpha * i.alpha)
      .setVisible(true);
  }

  /** Test probe: the sprite and the halo as last placed (the floor rim shows as the halo's tint and alpha). */
  haloState(): { sprite: string; visible: boolean; tint: number; alpha: number } {
    const h = this.pt.halo;
    return { sprite: this.pt.spriteName, visible: !!h?.visible, tint: h?.tintTopLeft ?? 0, alpha: h?.alpha ?? 0 };
  }

  shadowPose(dx: number, dy: number, scaleMul: number, alphaMul: number): void {
    shadowPose(this.pt, dx, dy, scaleMul, alphaMul);
  }

  hide(): void {
    this.pt.glow?.setVisible(false);
    this.pt.halo?.setVisible(false);
    this.pt.aura?.setVisible(false);
    this.pt.foeRim?.setVisible(false);
    this.pt.foePip?.setVisible(false);
    this.pt.foeFloor?.setVisible(false);
    this.pt.shadow?.setVisible(false);
    this.image.setVisible(false);
    this.flashLeft = 0;
    this.holdLeft = 0;
    this.jitterUntil = 0;
    this.recoilAt = -1;
    this.lungeAt = -1;
    this.washAlpha = 0;
    this.wash?.setVisible(false);
  }

  destroy(): void {
    if (this.washSync) (this.scene.events as Phaser.Events.EventEmitter | undefined)?.off('prerender', this.washSync);
    this.wash?.destroy();
    this.pt.glow?.destroy();
    this.pt.halo?.destroy();
    this.pt.aura?.destroy();
    this.pt.foeRim?.destroy();
    this.pt.foePip?.destroy();
    this.pt.foeFloor?.destroy();
    this.pt.shadow?.destroy();
    this.image.destroy();
  }
}
