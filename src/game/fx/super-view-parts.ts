import { SERIF_FONT } from './fx-font';
import type Phaser from 'phaser';
import { SUPER_NAMES, type Element } from '@core/index';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, resolutionOf, viewHeight } from '../boot/viewport';
import { HERO_IMAGE_NAME, drawnBox } from '../views/hero-scale';
import { DOLLY_MAX, DROP_K } from '../views/pose-depth';
import { viewBox } from './arena-pan';
import { punchAnchor } from './arena-camera';
import { ELEMENT_COLORS } from './element-colors';
import { BAND_KEY } from '../hud/banner-lanes';
import { setCutBand } from '../hud/cut-numbers';
import { PUNCH_ZOOM, titleAlpha, type SuperFrame } from './super-cinematic';
import {
  BAND_H, CASTER_WEIGHT, bandExt, bandHidesWeather, sweptSpan,
  type BandSlot, type Rect, type Span,
} from './super-band';
import { fitInBox } from './super-fit';
import { NAME_SAFE_W, PORTRAIT_PX, bigTitleBox, fitTitlePx, nameHalfWidth, portraitCx } from './super-layout';
import { mute } from './grim-fx';

/** Private layout helpers of the super cinematic (split from super-view.ts, as character-view-parts.ts is from character-view.ts). */

/** One fighter's live drawn box in core units. */
export type FighterBox = { x0: number; x1: number; top: number; bottom: number; caster: boolean };
/** The name of super `superId` (WP-arcade-supers: the race supers; 0 and unknown ids are the generic burst). */
export const superName = (superId: number): string => SUPER_NAMES[superId] ?? SUPER_NAMES[0] ?? 'ELEMENTAL BURST';
/** See-through, so a foe standing behind the band stays visible (qa-r3-super-cinematic-hides-action). */
const BAND_OPACITY = 0.5;
/** 72 and 52 logical px stay about 17 and 12 CSS px on the 390x844 phone's letterboxed canvas (about 304 px wide). */
const NAME_PX = 72;

/**
 * The band wash: a dark, desaturated tone of the element colour. Air is pale (0xc8f0ff), so its usual grade left a washed
 * stripe on the pale air floor; it gets a deeper storm slate so the pale name, edge rules and glow read against it.
 */
export const bandFill = (element: Element): number => (element === 'air' ? mute(ELEMENT_COLORS.air, 0.5, 0.12) : mute(ELEMENT_COLORS[element], 0.45, 0.5));

/** Name outline width: a pale element tint (Air) over a pale sky needs a thicker dark outline to stay readable (QA r73). */
export const nameStrokePx = (tint: number): number => {
  const luma = (((tint >> 16) & 255) * 299 + ((tint >> 8) & 255) * 587 + (tint & 255) * 114) / 255000;
  return luma > 0.6 ? 9 : 5;
};
const SUB_PX = 52;
/** The cut-in portrait is a cut-out of the caster (no box behind it) with a soft element-colour glow, so it reads as a luminous close-up, not a framed card (qa-r27). */
const GLOW_RINGS = 7;
/** The probe's `dim` stays the plan's value; the overlay is drawn this many times darker (a hard darken, SF/MvC style). */
const DIM_GAIN = 1.75;
const LINES = 26;
const GLOW_R0 = 70;
/** Over the characters (0), under the caster (lifted to DIM_DEPTH + 1), the band and the hit sparks (10). */
export const DIM_DEPTH = 5;
/** The highest depth the cut-in draws at (title and portrait, DIM_DEPTH + 3), on the arena scene; lifted foes sit at DIM_DEPTH + 2.9. */
export const SUPER_TOP_DEPTH = DIM_DEPTH + 3;
/** Logical px the dim and band reach past each side of the 1280 box, so they cover the wide view (viewport.ts `enableWideView`, at most the 1920 world). */
const WIDE_SIDE = 320;
export const SPAN = LOGICAL_WIDTH + 2 * WIDE_SIDE;
/** The element burst: over the dim, under the lifted caster. */


/** A hero body image on the display list: structural check of the fields `drawnBox` reads. */
function isHeroImage(o: Phaser.GameObjects.GameObject): o is Phaser.GameObjects.Image {
  const i = o as Partial<Phaser.GameObjects.Image>;
  return i.frame !== undefined && typeof i.displayWidth === 'number' && typeof i.displayHeight === 'number' && typeof i.x === 'number' && typeof i.y === 'number';
}

export type RunnerParts = ReturnType<typeof createParts>;

/** The game objects of one cinematic (all hidden until a cut starts); `text` is the bold serif title style. */
export function createParts(scene: Phaser.Scene) {
  const text = (size: number): Phaser.GameObjects.Text =>
    scene.add
      .text(0, 0, '', { fontFamily: SERIF_FONT, fontSize: `${String(size)}px`, fontStyle: 'bold', color: '#d8d2c4', stroke: '#0a0806', strokeThickness: 5, resolution: resolutionOf(scene) })
      .setOrigin(0.5)
      .setDepth(DIM_DEPTH + 3);
  return {
    dim: scene.add.rectangle(0, 0, SPAN, Math.max(LOGICAL_HEIGHT, viewHeight(scene)), 0).setOrigin(0).setDepth(DIM_DEPTH),
    band: scene.add.rectangle(0, 0, SPAN, BAND_H, 0).setOrigin(0, 0.5).setDepth(DIM_DEPTH + 2),
    // Element-colour rules along the band edges and the speed lines through it, in band-relative coordinates (placed like the band).
    edges: scene.add.graphics().setDepth(DIM_DEPTH + 2.5),
    glow: scene.add.graphics().setDepth(DIM_DEPTH + 2.8).setBlendMode('ADD'),
    portrait: scene.add.image(0, 0, '__DEFAULT').setDepth(DIM_DEPTH + 3),
    name: text(NAME_PX),
    sub: text(SUB_PX),
  };
}


/** Paints the element glow pool, band edge rules and speed lines for a band of scale `k` and half-extent `ext`. */
function paintBandArt(parts: RunnerParts, tint: number, k: number, ext: number): void {
  // A soft pool of the element colour behind the cut-out: stacked translucent discs from wide and faint to tight and bright.
  parts.glow.clear();
  const step = Math.min(9 * k, (ext + 8 - GLOW_R0 * k) / GLOW_RINGS);
  for (let i = 0; i < GLOW_RINGS; i++) parts.glow.fillStyle(tint, 0.05 + i * 0.012).fillCircle(0, 0, GLOW_R0 * k + (GLOW_RINGS - i) * step);
  parts.edges.clear();
  parts.edges.fillStyle(tint, 0.9).fillRect(-WIDE_SIDE, -ext, SPAN, 6).fillRect(-WIDE_SIDE, ext - 6, SPAN, 6);
  // Speed lines: thin streaks of the element colour at fixed (hash-spaced) heights and lengths, no randomness.
  for (let i = 0; i < LINES; i++) {
    const h = (i * 2654435761) >>> 0;
    const y = (-BAND_H * k) / 2 + 8 + (h % Math.max(1, Math.round(BAND_H * k) - 16));
    const len = 160 + ((h >>> 8) % 340);
    const x = ((h >>> 16) % (LOGICAL_WIDTH - len));
    parts.edges.fillStyle(tint, 0.22).fillRect(x, y, len, 2);
  }
}

/** Every tracked fighter's live drawn box in core units (1 decimal), through the view `v`. */
export function describeFighters(tracked: readonly { img: Phaser.GameObjects.Image; caster: boolean }[], v: { x: number; y: number; scale: number }): readonly FighterBox[] {
  const r1 = (n: number): number => Math.round(n * 10) / 10;
  return tracked.map(({ img, caster }) => {
    const d = drawnBox(img, { x: 0, y: 0, w: 0, h: 0 });
    return { x0: r1((d.x - v.x) / v.scale), x1: r1((d.x + d.w - v.x) / v.scale), top: r1((d.y - v.y) / v.scale), bottom: r1((d.y + d.h - v.y) / v.scale), caster };
  });
}

/** The caster's and every other visible hero's vertical span (screen px, swept over the cut) for the band row search. */
export function collectFighters(scene: Phaser.Scene, caster: Phaser.GameObjects.Image, vb: { x: number; y: number; scale: number }, spy: number, zPeak: number, reducedMotion: boolean, scratch: { x: number; y: number; w: number; h: number }): { spans: Span[]; tracked: { img: Phaser.GameObjects.Image; caster: boolean }[] } {
  const spans: Span[] = [];
  const tracked: { img: Phaser.GameObjects.Image; caster: boolean }[] = [];
  const track = (im: Phaser.GameObjects.Image, isCaster: boolean): void => {
    const d = drawnBox(im, scratch);
    let top = (d.y - vb.y) / vb.scale;
    let bottom = (d.y + d.h - vb.y) / vb.scale;
    if (isCaster && !reducedMotion) {
      const h = bottom - top;
      top -= DOLLY_MAX * h;
      bottom += DROP_K * h;
    }
    spans.push(sweptSpan(top, bottom, spy, zPeak, isCaster ? CASTER_WEIGHT : 1));
    tracked.push({ img: im, caster: isCaster });
  };
  track(caster, true);
  for (const o of scene.children.getAll('name', HERO_IMAGE_NAME)) {
    if (o === caster || !isHeroImage(o) || !o.visible || o.alpha <= 0) continue;
    const d = drawnBox(o, scratch);
    const x0 = (d.x - vb.x) / vb.scale;
    if (x0 + d.w / vb.scale < -WIDE_SIDE || x0 > LOGICAL_WIDTH + WIDE_SIDE) continue;
    track(o, false);
  }
  return { spans, tracked };
}

/** Positions and fades the cinematic parts for one frame (`v` the visible window, `l` the band layout). */
export function placeParts(parts: RunnerParts, v: { x: number; y: number; scale: number }, frame: SuperFrame, l: { dx: number; bandY: number; bandK: number; pcx: number; nameCx: number }): void {
  const put = (o: Phaser.GameObjects.Components.Transform & { setAlpha(a: number): unknown }, sx: number, sy: number, a: number): void => {
    o.setPosition(v.x + sx * v.scale, v.y + sy * v.scale);
    o.setAlpha(a);
  };
  for (const o of [parts.dim, parts.band, parts.edges, parts.name, parts.sub]) o.setScale(v.scale);
  parts.glow.setScale(v.scale);
  const fit = fitInBox(parts.portrait.frame.realWidth, parts.portrait.frame.realHeight, PORTRAIT_PX * l.bandK * v.scale);
  parts.portrait.setDisplaySize(fit.w, fit.h);
  put(parts.dim, -WIDE_SIDE, 0, Math.min(1, frame.dim * DIM_GAIN));
  put(parts.band, l.dx - WIDE_SIDE, l.bandY, frame.bandAlpha * BAND_OPACITY);
  put(parts.edges, l.dx, l.bandY, frame.bandAlpha);
  put(parts.glow, l.dx + l.pcx, l.bandY, frame.bandAlpha);
  put(parts.portrait, l.dx + l.pcx, l.bandY, frame.bandAlpha);
  put(parts.name, l.dx + l.nameCx, l.bandY - 26 * l.bandK, titleAlpha(frame.bandAlpha));
  put(parts.sub, l.dx + l.nameCx, l.bandY + 44 * l.bandK, titleAlpha(frame.bandAlpha));
}

/** Foes the band crosses (other than the caster, span 0) with their depth, lifted over the band. */
export function liftCrossed(spans: readonly Span[], tracked: readonly { img: Phaser.GameObjects.Image; caster: boolean }[], bandY: number, ext: number): { img: Phaser.GameObjects.Image; depth: number }[] {
  const out: { img: Phaser.GameObjects.Image; depth: number }[] = [];
  spans.forEach((sp, i) => {
    const t = tracked[i];
    if (i === 0 || !t || !(bandY + ext > sp.top && bandY - ext < sp.bottom)) return;
    out.push({ img: t.img, depth: t.img.depth });
    t.img.setDepth(DIM_DEPTH + 2.9);
  });
  return out;
}

/** Colours, portrait and title text for a new cut; returns the portrait and title centres. */
export function styleBand(parts: RunnerParts, caster: { element: Element }, img: Phaser.GameObjects.Image, superId: Parameters<typeof superName>[0], slot: BandSlot, side: number, portraitOn: boolean, avoid: Rect[]): { pcx: number; nameCx: number } {
  const k = slot.k;
  const ext = slot.ext;
  // Grim grade: the band is a dark, desaturated wash of the element colour (the element word below is the main cue).
  parts.band.setFillStyle(bandFill(caster.element)).setSize(SPAN, BAND_H * k);
  const tint = mute(ELEMENT_COLORS[caster.element], 0.95, 1.05);
  parts.name.setColor(`#${tint.toString(16).padStart(6, '0')}`).setStroke('#0a0806', nameStrokePx(tint));
  paintBandArt(parts, tint, k, ext);
  parts.portrait.setTexture(img.texture.key, img.frame.name).setFlipX(img.flipX);
  const fit = fitInBox(img.frame.realWidth, img.frame.realHeight, PORTRAIT_PX * k);
  parts.portrait.setDisplaySize(fit.w, fit.h);
  let safe = Math.min(NAME_SAFE_W, 2 * nameHalfWidth(slot.y, ext, avoid));
  let nameCx = LOGICAL_WIDTH / 2;
  if (k > 1) {
    const box = bigTitleBox(side, k, portraitOn);
    nameCx = box.cx;
    safe = box.w;
  }
  const namePx = Math.round(NAME_PX * k);
  parts.name.setFontSize(namePx).setText(superName(superId));
  parts.name.setFontSize(fitTitlePx(namePx, parts.name.width, safe));
  // The element as a word too: the band colour is not the only cue.
  const subPx = Math.round(SUB_PX * k);
  parts.sub.setFontSize(subPx).setText(caster.element.toUpperCase());
  parts.sub.setFontSize(fitTitlePx(subPx, parts.sub.width, safe));
  return { pcx: portraitCx(side, k), nameCx };
}

/** The caster's zoom anchor (px, py), the view box and the side of the screen it stands on. */
export function casterAnchor(scene: Phaser.Scene, img: Phaser.GameObjects.Image): { vb: { x: number; y: number; scale: number }; px: number; py: number; casterSide: -1 | 1 } {
  const b = drawnBox(img, { x: 0, y: 0, w: 0, h: 0 });
  // The drawn box in screen px (the pan moves the world under the 1280 screen the band is laid out in).
  const vb = viewBox(scene, 1);
  const sx0 = (b.x - vb.x) / vb.scale;
  const sx1 = (b.x + b.w - vb.x) / vb.scale;
  // Zoom about a point that keeps the whole caster on screen (the box centre alone pushes a caster at the edge out of it).
  const px = vb.x + punchAnchor(sx0, sx1, 1 + PUNCH_ZOOM, LOGICAL_WIDTH, 40, 40) * vb.scale;
  // The band slides in from the caster's half of the screen, with the portrait (as the caster faces) on that side.
  return { vb, px, py: b.y + b.h / 2, casterSide: (sx0 + sx1) / 2 < LOGICAL_WIDTH / 2 ? -1 : 1 };
}

/** The title's screen rectangle for the state report. */
export function nameRect(name: Phaser.GameObjects.Text, cx: number, bandY: number, k: number): { x0: number; y0: number; x1: number; y1: number } {
  return { x0: cx - name.width / 2, y0: bandY - 26 * k - name.height / 2, x1: cx + name.width / 2, y1: bandY - 26 * k + name.height / 2 };
}

/** Shows every part (minus the portrait and glow when the band has no room for it) and publishes the cut band to the weather and number layers. */
export function showBand(scene: Phaser.Scene, parts: RunnerParts, portraitOn: boolean, bandY: number, bandK: number): void {
  for (const o of Object.values(parts)) o.setVisible(true);
  if (!portraitOn) {
    parts.portrait.setVisible(false);
    parts.glow.setVisible(false);
  }
  scene.registry.set(BAND_KEY, bandHidesWeather(bandY, bandK));
  setCutBand(scene.registry, { top: bandY - bandExt(bandK), bottom: bandY + bandExt(bandK) });
}
