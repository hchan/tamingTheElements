import type Phaser from 'phaser';
import { EntityFlag, arcadePlayfield, type Element, type RenderCharacter } from '@core/index';
import { gradedHeroTexture } from '../fx/hero-grade';
import { LUNGE_TICKS, RECOIL_TICKS, lungeOffset, recoilPose } from '../fx/hit-feel';
import { HERO_IMAGE_NAME, arcadeHeroScale, boxSpanX, visualBox, wallSettleX, type Box, type SpanX } from './hero-scale';
import { displayScaleOf } from './display-scale';
import { getPrefs } from '../platform/a11y/prefs';
import { ghostAlpha, shimmerEndFlash } from './shimmer';
import { SHADOW_ALPHA_CAP } from './pose-depth';
import { floorRim } from './floor-rim';
import { WisperaStormView, stormPlan } from '../fx/wispera-storm-view';
import {
  AURA_ALPHA, AURA_TINT, FOE_MARK_KEY, FOE_RING_KEY, foeCueTextures, FOE_AURA_BOOST, FOE_AURA_TINT, FOE_PIP_ALPHA, FOE_PIP_GAP, FOE_PIP_SIZE, FOE_PIP_TINT, FOE_FLOOR_ALPHA, FOE_FLOOR_H, FOE_FLOOR_SCALE_W, FOE_FLOOR_TINT, FOE_RIM_ALPHA, FOE_RIM_SCALE_H, FOE_RIM_SCALE_W, FOE_RIM_TINT, FOE_SHADOW_TINT, groundShadowAlpha, groundShadowWidth, BRIGHT_AURA_ALPHA, BRIGHT_PALE, FLASH_FILL_FRAMES, FLASH_TINT_FRAMES, FROZEN_TINT, GLOW_ALPHA, GLOW_KEY, GLOW_SPRITES, GLOW_TINT,
  GLOW_TINT_BY_SPRITE, HALO_ALPHA, JITTER_PX, LAVAX_GLOW_ALPHA, LAVAX_HALO_ALPHA, MAP_SPRITES, MAX_HOLD_FRAMES, TINT_MULTIPLY, ensureFrames, flashWashAlpha,
  frameName, glowTexture, lerp, liftToWhite, softGlowTexture, tintStage, type MapSprite,
} from './character-view-parts';
export {
  CLASSIC_SPRITE_SCALE, FLASH_FILL_FRAMES, FLASH_TAIL_ALPHA, FLASH_TINT_FRAMES, FLASH_WASH_ALPHA, FROZEN_TINT, GLOW_SPRITES, JITTER_PX, MAP_SPRITES, MAX_HOLD_FRAMES,
  flashWashAlpha, flipForDir, frameName, frameSetFor, framesOf, frozenTintOf, lerp, liftToWhite, tintStage, type FrameSet, type MapSprite, type TintStage,
} from './character-view-parts';
import { brightFloorNow, floorElementNow, setBrightFloor, setFloorElement } from './floor-state';
export { floorElementNow, setBrightFloor, setFloorElement };

/** One pooled character sprite; `apply` is the only thing that touches Phaser state each frame. */
export class CharacterView {
  readonly image: Phaser.GameObjects.Image;
  private glow: Phaser.GameObjects.Image | undefined;
  private halo: Phaser.GameObjects.Image | undefined;
  private aura: Phaser.GameObjects.Image | undefined;
  /** Flag-off Wispera storm lightning (fx/wispera-storm.ts); no Graphics exists until the flag is on. */
  private storm: WisperaStormView | undefined;
  /** Foe-only crimson rim glow and head pip (mirror readability). */
  private foeRim: Phaser.GameObjects.Image | undefined;
  private foePip: Phaser.GameObjects.Image | undefined;
  private foeFloor: Phaser.GameObjects.Image | undefined;
  /** Soft elliptical ground shadow under the feet (Arcade, `fit`). */
  private shadow: Phaser.GameObjects.Image | undefined;
  /** The shadow as `placeShadow` last set it (the depth step offsets from these). */
  private shadowX = 0;
  private shadowY = 0;
  private shadowW = 0;
  private shadowA = 0;
  private spriteName = '';
  /** The character is on the opposing team: its aura and shadow take the foe tint so a same-silhouette mirror stays readable. */
  private foe = false;
  private sprite: MapSprite | undefined;
  /** Element of the character shown (hit colour of its attacks). */
  element: Element = 'void';
  /**
   * The view is the only owner of the tint: the flash counts rendered frames here instead of a wall-clock timer, so
   * it cannot expire between two renders, the frozen tint cannot overwrite it, and it holds while the sim is paused.
   */
  private flashLeft = 0;
  private flashTint = 0xffffff;
  /** Rendered frames the flash holds before it starts to age (view-only hit-stop on heavy hits). */
  private holdLeft = 0;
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
  /** True once this frame's recoil has been applied after the pose layer (it must not compound while paused). */
  private recoilDone = false;
  /** Scratch for the drawn body box and its rotated x-span (no per-frame allocation). */
  private readonly vbScratch: Box = { x: 0, y: 0, w: 0, h: 0 };
  private readonly spanScratch: SpanX = { min: 0, max: 0 };
  /** The sim box's x edges this frame (for the wall settle). */
  private simMin = 0;
  private simMax = 0;

  /**
   * `scale` is the display scale over the sim box (feet-anchored). With `fit` (Arcade) it is chosen per body from its box
   * height (`arcadeHeroScale`) so a giant does not fill the screen, and the hero gets a ground shadow.
   */
  constructor(private readonly scene: Phaser.Scene, public scale = 1, private readonly fit = false) {
    this.image = scene.add.image(0, 0, '__DEFAULT').setOrigin(0, 0).setVisible(false);
    // Tagged so the super cut can find every fighter's body on the display list (a plain field: view tests stub the image).
    this.image.name = HERO_IMAGE_NAME;
  }

  /** Starts the hit flash: additive wash, then `tint`; `holdFrames` (heavy hits) freezes it on the wash for a few frames. */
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
    this.foe = c.team !== 0;
    const hidden = (c.flags & (EntityFlag.benched | EntityFlag.dead)) !== 0;
    this.image.setVisible(!hidden);
    if (hidden) {
      this.glow?.setVisible(false);
      this.halo?.setVisible(false);
      this.aura?.setVisible(false);
      this.storm?.apply(null, 0, 0, 0, 0);
      this.foeRim?.setVisible(false);
      this.foePip?.setVisible(false);
      this.foeFloor?.setVisible(false);
      this.shadow?.setVisible(false);
      this.flashLeft = 0;
      this.holdLeft = 0;
      this.washAlpha = 0;
      return;
    }
    if (c.sprite !== this.spriteName) {
      const key = `map:${c.sprite}`;
      this.spriteName = c.sprite;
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
    if (tick < this.jitterUntil) {
      if (live) this.jitterSign = -this.jitterSign;
      x += JITTER_PX * this.jitterSign;
      y -= JITTER_PX * this.jitterSign;
    }
    if (this.fit) this.scale = arcadeHeroScale(c.h);
    const k = this.scale * displayScaleOf(c.sprite);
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
    this.placeGlow(c.sprite, ax, ay, c.w * k, c.h * k);
    this.placeAura(ax, ay, c.w * k, c.h * k, (c.flags & EntityFlag.translucent) !== 0);
    this.placeStorm(c.sprite, ax + (c.w * k) / 2, ay + (c.h * k) / 2, Math.max(c.w, c.h) * k, tick);
    this.placeFoeCue(ax, ay, c.w * k, c.h * k, (c.flags & EntityFlag.translucent) !== 0);
    this.placeShadow(this.fit ? vb.x + vb.w / 2 : x + c.w / 2, y + c.h, c.w, k, (c.flags & EntityFlag.translucent) !== 0);
    if (this.fit) this.ensureHook();
    const stage = tintStage(this.flashLeft, frozenTint);
    this.washAlpha = Math.max(flashWashAlpha(this.flashLeft), ghost ? 0 : shimmerEndFlash(this.ghostEndAt < 0 ? -1 : tick - this.ghostEndAt));
    if (live && this.flashLeft > 0) {
      if (this.holdLeft > 0) this.holdLeft--;
      else this.flashLeft--;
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
    const h = this.halo;
    return { sprite: this.spriteName, visible: !!h?.visible, tint: h?.tintTopLeft ?? 0, alpha: h?.alpha ?? 0 };
  }

  /** A soft ellipse of pale light under the feet for `GLOW_SPRITES`, so they read on dark floors. */
  private placeGlow(sprite: string, x: number, y: number, w: number, h: number): void {
    const rim = floorRim(sprite, floorElementNow());
    if ((!GLOW_SPRITES.has(sprite) && !rim) || (brightFloorNow() && BRIGHT_PALE.has(sprite))) {
      this.glow?.setVisible(false);
      this.halo?.setVisible(false);
      return;
    }
    if (!this.glow) {
      const key = glowTexture(this.scene);
      if (!key) return;
      this.glow = this.scene.add.image(0, 0, key).setTint(GLOW_TINT).setAlpha(GLOW_ALPHA).setBlendMode(1);
    }
    const tint = rim?.tint ?? GLOW_TINT_BY_SPRITE[sprite] ?? GLOW_TINT;
    const lavax = sprite === 'lavax';
    const softKey = lavax ? softGlowTexture(this.scene) : undefined;
    this.glow.setTexture(softKey ?? GLOW_KEY).setTint(tint).setAlpha(rim ? rim.alpha : lavax ? LAVAX_GLOW_ALPHA : GLOW_ALPHA);
    this.glow.setVisible(true).setDepth(this.image.depth - 0.5);
    this.glow.setPosition(x + w / 2, y + h * 0.66).setDisplaySize(w * 1.15, h * 0.62);
    // A pale rim of light around the body (a soft halo just behind the sprite) so a dark or translucent hero keeps its outline on a dark floor.
    this.halo ??= this.scene.add.image(0, 0, this.glow.texture.key).setTint(GLOW_TINT).setAlpha(HALO_ALPHA).setBlendMode(1);
    this.halo.setTexture(softKey ?? GLOW_KEY).setTint(tint).setAlpha(rim ? rim.alpha : lavax ? LAVAX_HALO_ALPHA : HALO_ALPHA).setVisible(true).setDepth(this.image.depth - 0.4);
    this.halo.setPosition(x + w / 2, y + h * 0.5).setDisplaySize(w * (sprite === 'lavax' ? 1.75 : 1.5), h * (sprite === 'lavax' ? 1.5 : 1.35));
  }

  private placeStorm(sprite: string, cx: number, cy: number, r: number, tick: number): void {
    const plan = stormPlan(sprite, cx, cy, r, tick, getPrefs().reduceMotion);
    if (!plan && !this.storm) return;
    (this.storm ??= new WisperaStormView(this.scene)).apply(plan, cx, cy, r, this.image.depth - 0.2);
  }

  /** A soft dark halo hugging the body (normal blend, above the additive glow) so every hero reads on a bright floor. */
  private placeAura(x: number, y: number, w: number, h: number, ghost: boolean): void {
    if (!this.aura) {
      const key = glowTexture(this.scene);
      if (!key) return;
      this.aura = this.scene.add.image(0, 0, key);
    }
    this.aura.setTint(this.foe ? FOE_AURA_TINT : AURA_TINT);
    const pale = brightFloorNow() && BRIGHT_PALE.has(this.spriteName);
    // Wispera is a small translucent mist: a wider, denser dark pool so it holds a silhouette on the pale ice (QA r22); Echo, a near-white tornado, gets a milder version (QA r129).
    const wisp = pale && this.spriteName === 'wispera';
    this.aura
      .setVisible(true)
      .setDepth(this.image.depth - 0.3)
      .setAlpha(pale ? Math.min(1, BRIGHT_AURA_ALPHA * (wisp ? 1.4 : 1.25)) * (ghost ? 0.8 : 1) : ghost ? AURA_ALPHA * 0.5 : AURA_ALPHA * (this.foe ? FOE_AURA_BOOST : 1))
      .setPosition(x + w / 2, y + h * 0.52)
      .setDisplaySize(w * (pale ? (wisp ? 1.7 : 1.6) : 1.3), h * (pale ? (wisp ? 1.55 : 1.45) : 1.22));
  }

  /** Foe only: a crimson additive rim behind the body and a pip above the head, so a same-hero mirror is readable at a glance. */
  private placeFoeCue(x: number, y: number, w: number, h: number, ghost: boolean): void {
    if (!this.foe) {
      this.foeRim?.setVisible(false);
      this.foePip?.setVisible(false);
      this.foeFloor?.setVisible(false);
      return;
    }
    if (!foeCueTextures(this.scene)) return;
    const k = ghost ? 0.5 : 1;
    this.foeRim ??= this.scene.add.image(0, 0, FOE_RING_KEY).setTint(FOE_RIM_TINT);
    this.foeRim
      .setVisible(true)
      .setDepth(this.image.depth - 0.35)
      .setAlpha(FOE_RIM_ALPHA * k)
      .setPosition(x + w / 2, y + h * 0.52)
      .setDisplaySize(w * FOE_RIM_SCALE_W, h * FOE_RIM_SCALE_H);
    this.foePip ??= this.scene.add.image(0, 0, FOE_MARK_KEY).setTint(FOE_PIP_TINT);
    this.foePip
      .setVisible(true)
      .setDepth(this.image.depth + 0.5)
      .setAlpha(FOE_PIP_ALPHA * k)
      .setPosition(x + w / 2, y - FOE_PIP_GAP)
      .setDisplaySize(FOE_PIP_SIZE, FOE_PIP_SIZE);
    // A flat crimson ring on the floor under the feet: the body-independent mark that still reads when both heroes share a sprite and palette.
    this.foeFloor ??= this.scene.add.image(0, 0, FOE_RING_KEY).setTint(FOE_FLOOR_TINT);
    this.foeFloor
      .setVisible(true)
      .setDepth(this.image.depth - 0.2)
      .setAlpha(FOE_FLOOR_ALPHA * k)
      .setPosition(x + w / 2, y + h - 4)
      .setDisplaySize(w * FOE_FLOOR_SCALE_W, FOE_FLOOR_H);
  }

  /**
   * A soft dark ellipse on the floor under the feet (fx-scale only; the sim box is unchanged). Sits just under the sprite in
   * depth so it never covers a hero, and keeps its size while the hero bobs or squashes.
   */
  private placeShadow(cx: number, feetY: number, w: number, k: number, ghost: boolean): void {
    if (!this.fit) return;
    if (!this.shadow) {
      const key = glowTexture(this.scene);
      if (!key) return;
      this.shadow = this.scene.add.image(0, 0, key);
    }
    this.shadow.setTint(this.foe ? FOE_SHADOW_TINT : 0x000000);
    const floor = brightFloorNow() ? 'air' : floorElementNow();
    const sw = w * k * 0.95 * (this.foe ? 1.25 : 1) * groundShadowWidth(floor);
    this.shadowX = cx;
    this.shadowY = feetY - 2;
    this.shadowW = sw;
    this.shadowA = groundShadowAlpha(ghost ? 0.25 : this.foe ? 0.95 : 0.55, floor);
    this.shadow
      .setVisible(true)
      .setDepth(this.image.depth - 0.6)
      .setAlpha(this.shadowA)
      .setPosition(this.shadowX, this.shadowY)
      .setDisplaySize(sw, sw * 0.26);
  }

  /**
   * Depth step (pose-depth.ts): moves the shadow with the dropped feet, grows and darkens it. Applies on top of the base
   * placement of this frame, so it is idempotent (apply() re-places the shadow every frame).
   */
  shadowPose(dx: number, dy: number, scaleMul: number, alphaMul: number): void {
    const sh = this.shadow;
    if (!this.fit || !sh || !sh.visible) return;
    const sw = this.shadowW * scaleMul;
    sh.setPosition(this.shadowX + dx, this.shadowY + dy).setDisplaySize(sw, sw * 0.26).setAlpha(Math.min(SHADOW_ALPHA_CAP, this.shadowA * alphaMul));
  }

  hide(): void {
    this.glow?.setVisible(false);
    this.halo?.setVisible(false);
    this.aura?.setVisible(false);
    this.storm?.apply(null, 0, 0, 0, 0);
    this.foeRim?.setVisible(false);
    this.foePip?.setVisible(false);
    this.foeFloor?.setVisible(false);
    this.shadow?.setVisible(false);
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
    this.glow?.destroy();
    this.halo?.destroy();
    this.aura?.destroy();
    this.storm?.destroy();
    this.foeRim?.destroy();
    this.foePip?.destroy();
    this.foeFloor?.destroy();
    this.shadow?.destroy();
    this.image.destroy();
  }
}
