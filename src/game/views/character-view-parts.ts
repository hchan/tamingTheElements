import type Phaser from 'phaser';
import { StatusId, type RenderView } from '@core/index';
import manifest from '../assets/manifest.generated.json';
import { SHADOW_ALPHA_CAP } from './pose-depth';
import { WisperaStormView, stormPlan } from '../fx/wispera-storm-view';
import { floorRim } from './floor-rim';
import { brightFloorNow, floorElementNow } from './floor-state';
/** Classic draws sprites this much larger than their hitbox, anchored at the feet centre (display only; the box is unchanged). */
export const CLASSIC_SPRITE_SCALE = 1.4;
export const FROZEN_TINT = 0x88ccff;
/**
 * Hit flash (FUN-DESIGN section 3, VISUAL-QA V6): a bright additive wash for 2 rendered frames, then the hit tint for 8 (red in
 * Classic, so a hit reads as an injury). Additive, not a solid fill: a fill paints every opaque or soft-edged texel pure white
 * and reads as a hard rectangle; adding light keeps the baked outline and shading, so the flash follows the silhouette.
 */
export const FLASH_FILL_FRAMES = 2;
/** Presentation-only hit-stop: at most this many rendered frames the flash holds on a heavy hit (the sim is never paused). */
export const MAX_HOLD_FRAMES = 6;
export const FLASH_TINT_FRAMES = 8;
/** Peak and tail of the flash light, as the alpha of an additive copy of the sprite (so it can only light texels the sprite has). */
export const FLASH_WASH_ALPHA = 0.38;
export const FLASH_TAIL_ALPHA = 0.12;
/** Hit-stop jitter amplitude in px. */
export const JITTER_PX = 2;
/** Phaser.TintModes values (a type-only Phaser import keeps this module loadable in Node tests). */
export const TINT_MULTIPLY = 0;
export const TINT_FILL = 1;

export type TintStage = 'wash' | 'hit' | 'frozen' | 'none';

/** Alpha of the additive flash copy for the flash frames left: a short peak, then a soft linear fade (QA r26: no hard tinted cut-outs). */
export function flashWashAlpha(flashLeft: number): number {
  if (flashLeft > FLASH_TINT_FRAMES) return FLASH_WASH_ALPHA;
  return flashLeft > 0 ? (FLASH_TAIL_ALPHA * flashLeft) / FLASH_TINT_FRAMES : 0;
}

/** `c` moved halfway to white (the flash light is the hit colour, lifted so it reads as light, not a stain). */
export function liftToWhite(c: number): number {
  const r = (c >> 16) & 0xff, g = (c >> 8) & 0xff, b = c & 0xff;
  return (((r + 255) >> 1) << 16) | (((g + 255) >> 1) << 8) | ((b + 255) >> 1);
}

/** Which tint a character shows this frame, given the flash frames left: the flash wins over the frozen tint. */
/**
 * Whether a character shows the ice-blue freeze tint: only a Classic Tornado victim (status 5 live, legacy `freeze()` with
 * the colour change). Never in Arcade, where the `frozen` flag is never a victim freeze. The flag alone is not enough: it is
 * also set during a melee caster's cast recovery (PARITY C08), which legacy did not tint (`freeze(true)`).
 */
export function frozenTintOf(view: RenderView, id: number, arcade: boolean): boolean {
  if (arcade) return false;
  let tornado = false;
  view.forEachStatus(id, (st) => {
    if (st.id === StatusId.tornado) tornado = true;
  });
  return tornado;
}

export function tintStage(flashLeft: number, frozen: boolean): TintStage {
  if (flashLeft > FLASH_TINT_FRAMES) return 'wash';
  if (flashLeft > 0) return 'hit';
  return frozen ? 'frozen' : 'none';
}
export type FrameSet = 'left' | 'right' | 'up' | 'down';
export type Frames = readonly (readonly number[])[];
export interface MapSprite {
  readonly coords: readonly number[];
  readonly leftFrames?: Frames;
  readonly rightFrames?: Frames;
  readonly upFrames?: Frames;
  readonly downFrames?: Frames;
}
export const MAP_SPRITES = manifest.mapSprites as Readonly<Record<string, MapSprite>>;

/** Legacy `doAnimation`: north/south use the Up/Down reels, everything else the side reel. */
export function frameSetFor(dir: number): FrameSet {
  if (dir === 2) return 'up';
  if (dir === 6) return 'down';
  return dir >= 3 && dir <= 5 ? 'left' : 'right';
}

/** Legacy `flipIfNecessary`, driven by facing: west-ish directions mirror the sprite. */
export function flipForDir(dir: number): boolean {
  return dir >= 3 && dir <= 5;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function framesOf(sprite: MapSprite, set: FrameSet): Frames {
  const own = set === 'left' ? sprite.leftFrames : set === 'up' ? sprite.upFrames : set === 'down' ? sprite.downFrames : sprite.rightFrames;
  return own && own.length > 0 ? own : (sprite.rightFrames ?? []);
}

/** Registers the manifest's frame rectangles on the loaded `map:<sprite>` texture (idempotent). */
export function ensureFrames(scene: Phaser.Scene, key: string, sprite: MapSprite): void {
  const tex = scene.textures.get(key);
  const [, , w = 80, h = 80] = sprite.coords;
  for (const set of ['left', 'right', 'up', 'down'] as const) {
    framesOf(sprite, set).forEach(([fx = 0, fy = 0], i) => {
      const name = `${set}${String(i)}`;
      if (!tex.has(name)) tex.add(name, 0, fx, fy, w, h);
    });
  }
}

const FRAME_NAMES: Record<FrameSet, string[]> = { left: [], right: [], up: [], down: [] };
/** Frame name like `left3`, built once per (set, index) so the per-frame path allocates no strings. */
export function frameName(set: FrameSet, i: number): string {
  const names = FRAME_NAMES[set];
  return (names[i] ??= `${set}${String(i)}`);
}

/** Pale air beings that vanish on the dark floors: they get a soft additive ground glow under the sprite (display only). */
export const GLOW_SPRITES: ReadonlySet<string> = new Set(['wispera', 'echo', 'lavax', 'hyalia', 'zephra', 'umbrel']);
/** Lavax is near-black basalt: its light is a warm molten gold, so it reads as lit from within on the fire and earth floors. */
export const GLOW_TINT_BY_SPRITE: Readonly<Record<string, number>> = { lavax: 0xffa850 };
export const GLOW_KEY = 'hero-glow';
const SOFT_GLOW_KEY = 'hero-glow-soft';
/** Lavax rim alphas: lower than the pale heroes because additive gold piles up on the bright air floor. */
export const LAVAX_GLOW_ALPHA = 0.5;
export const LAVAX_HALO_ALPHA = 0.5;
export const GLOW_TINT = 0xb4d2ff;
export const GLOW_ALPHA = 0.65;
export const HALO_ALPHA = 0.4;
/** Normal-blend deep-indigo aura behind every hero: a pale or stony body keeps a dark edge on the bright air floor (display only). */
export const AURA_TINT = 0x120c28;
export const AURA_ALPHA = 0.42;
/** Foe-side aura and ground shadow (presentation only): a dark crimson so a mirror matchup tells the two bodies apart. */
export const FOE_AURA_TINT = 0x8a1020;
export const FOE_AURA_BOOST = 1.6;
export const FOE_SHADOW_TINT = 0x4a0508;
/** Foe-only mirror cue (element-neutral, presentation only): a normal-blend crimson rim glow (additive washed out on the bright floors) behind the body plus a bright pip above the head. */
export const FOE_RIM_TINT = 0xff2a38;
export const FOE_RIM_ALPHA = 0.95;
/** Rim glow size as a multiple of the drawn body (w, h): wider than the 1.3 x 1.22 dark aura so a red edge shows around the silhouette. */
export const FOE_RIM_SCALE_W = 1.9;
export const FOE_RIM_SCALE_H = 1.65;
export const FOE_PIP_TINT = 0xe01828;
export const FOE_PIP_ALPHA = 1;
/** Pip diameter in logical px and its gap above the body top. */
export const FOE_PIP_SIZE = 76;
export const FOE_PIP_GAP = 14;
/** Flat crimson floor ring under the foe's feet (mirror-foe-cue-faint-shot-evidence): a hard-edged ellipse wider than the body, independent of the sprite's palette. */
export const FOE_FLOOR_TINT = 0xff2a38;
export const FOE_FLOOR_ALPHA = 1;
export const FOE_FLOOR_SCALE_W = 1.6;
export const FOE_FLOOR_H = 34;
/** On the bright air floor the pale beings (Echo, Wispera) lose their additive light (it washes out) and get a deeper, wider aura instead. */
export const BRIGHT_AURA_ALPHA = 0.7;
export const BRIGHT_PALE: ReadonlySet<string> = new Set(['wispera', 'echo', 'zephra']);

/** The shared soft radial glow texture (64x64, white to transparent); undefined where no canvas is available (Node tests). */
export function glowTexture(scene: Phaser.Scene): string | undefined {
  try {
    if (scene.textures.exists(GLOW_KEY)) return GLOW_KEY;
    const t = scene.textures.createCanvas(GLOW_KEY, 64, 64);
    const ctx = t?.getContext();
    if (!t || !ctx) return undefined;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    t.refresh();
    return GLOW_KEY;
  } catch {
    return undefined;
  }
}

export const FOE_RING_KEY = 'foe-ring';
export const FOE_MARK_KEY = 'foe-mark';
/** Crisp foe textures (white, tinted crimson in the view): a hard-edged ring so the rim has an outline, and a down-chevron above the head. */
export function foeCueTextures(scene: Phaser.Scene): boolean {
  try {
    if (scene.textures.exists(FOE_RING_KEY) && scene.textures.exists(FOE_MARK_KEY)) return true;
    const ring = scene.textures.createCanvas(FOE_RING_KEY, 128, 128);
    const mark = scene.textures.createCanvas(FOE_MARK_KEY, 64, 64);
    const rc = ring?.getContext(), mc = mark?.getContext();
    if (!ring || !mark || !rc || !mc) return false;
    const g = rc.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [at, a] of [[0, 0.35], [0.72, 0.6], [0.8, 1], [0.9, 1], [0.93, 0.25], [1, 0]] as const) g.addColorStop(at, `rgba(255,255,255,${String(a)})`);
    rc.fillStyle = g;
    rc.fillRect(0, 0, 128, 128);
    mc.beginPath();
    mc.moveTo(4, 8);
    mc.lineTo(60, 8);
    mc.lineTo(32, 58);
    mc.closePath();
    mc.fillStyle = '#ffffff';
    mc.fill();
    ring.refresh();
    mark.refresh();
    return true;
  } catch {
    return false;
  }
}

/** A gaussian-style falloff (many stops, no visible edge) for the molten rim so it never reads as a blotch on a bright floor. */
export function softGlowTexture(scene: Phaser.Scene): string | undefined {
  try {
    if (scene.textures.exists(SOFT_GLOW_KEY)) return SOFT_GLOW_KEY;
    const t = scene.textures.createCanvas(SOFT_GLOW_KEY, 64, 64);
    const ctx = t?.getContext();
    if (!t || !ctx) return undefined;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (let i = 0; i < 8; i++) {
      const k = 1 - i / 8;
      g.addColorStop(i / 8, `rgba(255,255,255,${(0.7 * k * k * k).toFixed(3)})`);
    }
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    t.refresh();
    return SOFT_GLOW_KEY;
  } catch {
    return undefined;
  }
}

/** Ground shadow boost on the pale floors (display only): water and air blend with pale fighters (Echo, Curomo), so the shadow is darker and wider there; fire and earth keep 1. */
const GROUND_SHADOW_BOOST: Readonly<Record<string, { readonly alpha: number; readonly width: number }>> = {
  water: { alpha: 1.3, width: 1.15 },
  air: { alpha: 1.5, width: 1.2 },
};

/** Base ground-shadow alpha times the floor boost, clamped to the shared SHADOW_ALPHA_CAP (the per-pose clamp in character-view.ts, so the boost shows). `floor` is the floor element, or 'air' on the bright air stage. Pure. */
export function groundShadowAlpha(base: number, floor: string | undefined): number {
  const b = floor === undefined ? undefined : GROUND_SHADOW_BOOST[floor];
  return b ? Math.min(SHADOW_ALPHA_CAP, base * b.alpha) : base;
}

/** Ground-shadow width multiplier for the floor (1 off water and air). Pure. */
export function groundShadowWidth(floor: string | undefined): number {
  const b = floor === undefined ? undefined : GROUND_SHADOW_BOOST[floor];
  return b ? b.width : 1;
}

/** The attachment images and per-frame inputs the placement helpers read and write (owned by CharacterView, shared by reference). */
export interface PlaceParts {
  readonly scene: Phaser.Scene;
  readonly image: Phaser.GameObjects.Image;
  readonly fit: boolean;
  foe: boolean;
  spriteName: string;
  glow?: Phaser.GameObjects.Image;
  halo?: Phaser.GameObjects.Image;
  aura?: Phaser.GameObjects.Image;
  storm?: WisperaStormView;
  foeRim?: Phaser.GameObjects.Image;
  foePip?: Phaser.GameObjects.Image;
  foeFloor?: Phaser.GameObjects.Image;
  shadow?: Phaser.GameObjects.Image;
  /** The shadow as `placeShadow` last set it (the depth step offsets from these). */
  shadowX: number;
  shadowY: number;
  shadowW: number;
  shadowA: number;
}

/** A soft ellipse of pale light under the feet for `GLOW_SPRITES`, so they read on dark floors. */
export function placeGlow(p: PlaceParts, sprite: string, x: number, y: number, w: number, h: number): void {
  const rim = floorRim(sprite, floorElementNow());
  if ((!GLOW_SPRITES.has(sprite) && !rim) || (brightFloorNow() && BRIGHT_PALE.has(sprite))) {
    p.glow?.setVisible(false);
    p.halo?.setVisible(false);
    return;
  }
  if (!p.glow) {
    const key = glowTexture(p.scene);
    if (!key) return;
    p.glow = p.scene.add.image(0, 0, key).setTint(GLOW_TINT).setAlpha(GLOW_ALPHA).setBlendMode(1);
  }
  const tint = rim?.tint ?? GLOW_TINT_BY_SPRITE[sprite] ?? GLOW_TINT;
  const lavax = sprite === 'lavax';
  const softKey = lavax ? softGlowTexture(p.scene) : undefined;
  p.glow.setTexture(softKey ?? GLOW_KEY).setTint(tint).setAlpha(rim ? rim.alpha : lavax ? LAVAX_GLOW_ALPHA : GLOW_ALPHA);
  p.glow.setVisible(true).setDepth(p.image.depth - 0.5);
  p.glow.setPosition(x + w / 2, y + h * 0.66).setDisplaySize(w * 1.15, h * 0.62);
  // A pale rim of light around the body (a soft halo just behind the sprite) so a dark or translucent hero keeps its outline on a dark floor.
  p.halo ??= p.scene.add.image(0, 0, p.glow.texture.key).setTint(GLOW_TINT).setAlpha(HALO_ALPHA).setBlendMode(1);
  p.halo.setTexture(softKey ?? GLOW_KEY).setTint(tint).setAlpha(rim ? rim.alpha : lavax ? LAVAX_HALO_ALPHA : HALO_ALPHA).setVisible(true).setDepth(p.image.depth - 0.4);
  p.halo.setPosition(x + w / 2, y + h * 0.5).setDisplaySize(w * (sprite === 'lavax' ? 1.75 : 1.5), h * (sprite === 'lavax' ? 1.5 : 1.35));
}

export function placeStorm(p: PlaceParts, sprite: string, cx: number, cy: number, r: number, tick: number, reduceMotion: boolean): void {
  const plan = stormPlan(sprite, cx, cy, r, tick, reduceMotion);
  if (!plan && !p.storm) return;
  (p.storm ??= new WisperaStormView(p.scene)).apply(plan, cx, cy, r, p.image.depth - 0.2);
}

/** A soft dark halo hugging the body (normal blend, above the additive glow) so every hero reads on a bright floor. */
export function placeAura(p: PlaceParts, x: number, y: number, w: number, h: number, ghost: boolean): void {
  if (!p.aura) {
    const key = glowTexture(p.scene);
    if (!key) return;
    p.aura = p.scene.add.image(0, 0, key);
  }
  p.aura.setTint(p.foe ? FOE_AURA_TINT : AURA_TINT);
  const pale = brightFloorNow() && BRIGHT_PALE.has(p.spriteName);
  // Wispera is a small translucent mist: a wider, denser dark pool so it holds a silhouette on the pale ice (QA r22); Echo, a near-white tornado, gets a milder version (QA r129).
  const wisp = pale && p.spriteName === 'wispera';
  p.aura
    .setVisible(true)
    .setDepth(p.image.depth - 0.3)
    .setAlpha(pale ? Math.min(1, BRIGHT_AURA_ALPHA * (wisp ? 1.4 : 1.25)) * (ghost ? 0.8 : 1) : ghost ? AURA_ALPHA * 0.5 : AURA_ALPHA * (p.foe ? FOE_AURA_BOOST : 1))
    .setPosition(x + w / 2, y + h * 0.52)
    .setDisplaySize(w * (pale ? (wisp ? 1.7 : 1.6) : 1.3), h * (pale ? (wisp ? 1.55 : 1.45) : 1.22));
}

/** Foe only: a crimson additive rim behind the body and a pip above the head, so a same-hero mirror is readable at a glance. */
export function placeFoeCue(p: PlaceParts, x: number, y: number, w: number, h: number, ghost: boolean): void {
  if (!p.foe) {
    p.foeRim?.setVisible(false);
    p.foePip?.setVisible(false);
    p.foeFloor?.setVisible(false);
    return;
  }
  if (!foeCueTextures(p.scene)) return;
  const k = ghost ? 0.5 : 1;
  p.foeRim ??= p.scene.add.image(0, 0, FOE_RING_KEY).setTint(FOE_RIM_TINT);
  p.foeRim
    .setVisible(true)
    .setDepth(p.image.depth - 0.35)
    .setAlpha(FOE_RIM_ALPHA * k)
    .setPosition(x + w / 2, y + h * 0.52)
    .setDisplaySize(w * FOE_RIM_SCALE_W, h * FOE_RIM_SCALE_H);
  p.foePip ??= p.scene.add.image(0, 0, FOE_MARK_KEY).setTint(FOE_PIP_TINT);
  p.foePip
    .setVisible(true)
    .setDepth(p.image.depth + 0.5)
    .setAlpha(FOE_PIP_ALPHA * k)
    .setPosition(x + w / 2, y - FOE_PIP_GAP)
    .setDisplaySize(FOE_PIP_SIZE, FOE_PIP_SIZE);
  // A flat crimson ring on the floor under the feet: the body-independent mark that still reads when both heroes share a sprite and palette.
  p.foeFloor ??= p.scene.add.image(0, 0, FOE_RING_KEY).setTint(FOE_FLOOR_TINT);
  p.foeFloor
    .setVisible(true)
    .setDepth(p.image.depth - 0.2)
    .setAlpha(FOE_FLOOR_ALPHA * k)
    .setPosition(x + w / 2, y + h - 4)
    .setDisplaySize(w * FOE_FLOOR_SCALE_W, FOE_FLOOR_H);
}

/**
 * A soft dark ellipse on the floor under the feet (fx-scale only; the sim box is unchanged). Sits just under the sprite in
 * depth so it never covers a hero, and keeps its size while the hero bobs or squashes.
 */
export function placeShadow(p: PlaceParts, cx: number, feetY: number, w: number, k: number, ghost: boolean): void {
  if (!p.fit) return;
  if (!p.shadow) {
    const key = glowTexture(p.scene);
    if (!key) return;
    p.shadow = p.scene.add.image(0, 0, key);
  }
  p.shadow.setTint(p.foe ? FOE_SHADOW_TINT : 0x000000);
  const floor = brightFloorNow() ? 'air' : floorElementNow();
  const sw = w * k * 0.95 * (p.foe ? 1.25 : 1) * groundShadowWidth(floor);
  p.shadowX = cx;
  p.shadowY = feetY - 2;
  p.shadowW = sw;
  p.shadowA = groundShadowAlpha(ghost ? 0.25 : p.foe ? 0.95 : 0.55, floor);
  p.shadow
    .setVisible(true)
    .setDepth(p.image.depth - 0.6)
    .setAlpha(p.shadowA)
    .setPosition(p.shadowX, p.shadowY)
    .setDisplaySize(sw, sw * 0.26);
}

/**
 * Depth step (pose-depth.ts): moves the shadow with the dropped feet, grows and darkens it. Applies on top of the base
 * placement of this frame, so it is idempotent (apply() re-places the shadow every frame).
 */
export function shadowPose(p: PlaceParts, dx: number, dy: number, scaleMul: number, alphaMul: number): void {
  const sh = p.shadow;
  if (!p.fit || !sh || !sh.visible) return;
  const sw = p.shadowW * scaleMul;
  sh.setPosition(p.shadowX + dx, p.shadowY + dy).setDisplaySize(sw, sw * 0.26).setAlpha(Math.min(SHADOW_ALPHA_CAP, p.shadowA * alphaMul));
}
