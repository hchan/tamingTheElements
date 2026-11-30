import type Phaser from 'phaser';
import { SUPER_NAMES, type Element } from '@core/index';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, resolutionOf, viewHeight } from '../boot/viewport';
import { HERO_IMAGE_NAME, drawnBox } from '../views/hero-scale';
import { DOLLY_MAX, DROP_K } from '../views/pose-depth';
import { applyCamera, holdCamera, viewBox } from './arena-pan';
import { punchAnchor } from './arena-camera';
import { ELEMENT_COLORS } from './element-colors';
import { setCutBand } from '../hud/cut-numbers';
import { PUNCH_ZOOM, TICK_MS, superFrame, titleAlpha, type SuperFrame } from './super-cinematic';
import { BURST_COLOR, BURST_REACH, BURST_SHAPE, burstRadius, superBurst } from './super-burst';
import {
  BAND_H, BAND_HIGH_Y, CASTER_WEIGHT, LANDSCAPE_WINDOW, bandExt, bandHidesWeather, sweptSpan,
  type BandSlot, type BandWindow, type Rect, type Span,
} from './super-band';
import { fitInBox } from './super-fit';
import { NAME_SAFE_W, PORTRAIT_PX, PORTRAIT_X, bigTitleBox, fitTitlePx, nameHalfWidth, portraitCx, portraitRect } from './super-layout';
import { superBandSlot } from './super-slot';
import { embers, glowPair, mute, paintEmbers, softFill, softStroke, toPts } from './grim-fx';

/**
 * Phaser side of the super cinematic. The Phaser fx sink imports this module on the first super (Arcade only), so
 * Classic never downloads it; it imports nothing from the entry chunk, so loading it costs the Arena chunk only the
 * import call. Per scene, one dim overlay, one band, one portrait and two texts are made on the first super and reused;
 * a scene update listener exists only while a cinematic runs, and everything is dropped with the scene.
 */

// Re-exports keep every import path of the former single module working.
export { LANDSCAPE_WINDOW, bandExt, bandHidesWeather, sweptSpan, type BandSlot, type BandWindow, type Rect, type Span } from './super-band';
export { NAME_SAFE_W, bigTitleBox, fitTitlePx, nameHalfWidth, portraitCx, portraitRect, portraitSide } from './super-layout';
export { superBandSlot } from './super-slot';

/** The name of super `superId` (WP-arcade-supers: the race supers; 0 and unknown ids are the generic burst). */
export const superName = (superId: number): string => SUPER_NAMES[superId] ?? SUPER_NAMES[0] ?? 'ELEMENTAL BURST';
/** See-through, so a foe standing behind the band stays visible (qa-r3-super-cinematic-hides-action). */
const BAND_OPACITY = 0.5;
/** 72 and 52 logical px stay about 17 and 12 CSS px on the 390x844 phone's letterboxed canvas (about 304 px wide). */
const NAME_PX = 72;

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
const SPAN = LOGICAL_WIDTH + 2 * WIDE_SIDE;
/** The element burst: over the dim, under the lifted caster. */
const BURST_DEPTH = DIM_DEPTH + 0.5;

/** A hero body image on the display list: structural check of the fields `drawnBox` reads. */
function isHeroImage(o: Phaser.GameObjects.GameObject): o is Phaser.GameObjects.Image {
  const i = o as Partial<Phaser.GameObjects.Image>;
  return i.frame !== undefined && typeof i.displayWidth === 'number' && typeof i.displayHeight === 'number' && typeof i.x === 'number' && typeof i.y === 'number';
}

/** The caster's pooled character view (`FxTarget` in event-fx.ts): portrait texture and frame, lifted over the dim. */
export interface SuperCaster {
  readonly image: Phaser.GameObjects.Image;
  readonly element: Element;
}

/** Read-out for the test probe: the frame, the texts shown and the camera zoom over the fit zoom. */
export type SuperState = SuperFrame & {
  readonly name: string;
  readonly sub: string;
  readonly camZoom: number;
  /** The band slot chosen at the start (core units; the name and portrait rects are at rest). */
  readonly band: BandSlot & { readonly portrait: Rect | null; readonly name: Rect; readonly avoid: readonly Rect[]; readonly spans: readonly Span[]; readonly window: BandWindow; readonly viewHeight: number };
  /** Every fighter's live drawn box in core units, through the cut's camera. */
  readonly fighters: readonly { x0: number; x1: number; top: number; bottom: number; caster: boolean }[];
};

interface Runner {
  start(caster: SuperCaster, from: number, until: number, reduced: boolean, superId: number): void;
  state(): SuperState | undefined;
}

const runners = new WeakMap<Phaser.Scene, Runner>();
const bursts = new WeakMap<Phaser.Scene, () => SuperBurstState | undefined>();

/** Read-out for the test probe: the element burst's shape, age (view ticks) and path count while it is drawn. */
export interface SuperBurstState {
  readonly element: Element;
  readonly shape: string;
  readonly age: number;
  readonly paths: number;
}

/** The element burst drawn on the last frame in `scene` (test probe), or undefined when none. */
export function superBurstState(scene: Phaser.Scene): SuperBurstState | undefined {
  return bursts.get(scene)?.();
}

/** Starts (or restarts) the cinematic in `scene`; `tick` is the view tick and `paused` holds the sub-tick motion. */
export function superCut(scene: Phaser.Scene, caster: SuperCaster, from: number, until: number, reduced: boolean, tick: () => number, paused: () => boolean, superId = 0): void {
  let r = runners.get(scene);
  if (!r) {
    r = createRunner(scene, tick, paused);
    runners.set(scene, r);
  }
  r.start(caster, from, until, reduced, superId);
}

/** The running cinematic's frame in `scene` (test probe), or undefined. */
export function superState(scene: Phaser.Scene): SuperState | undefined {
  return runners.get(scene)?.state();
}

type RunnerParts = ReturnType<typeof createParts>;

/** The game objects of one cinematic (all hidden until a cut starts); `text` is the bold serif title style. */
function createParts(scene: Phaser.Scene) {
  const text = (size: number): Phaser.GameObjects.Text =>
    scene.add
      .text(0, 0, '', { fontFamily: 'Georgia, "Times New Roman", serif', fontSize: `${String(size)}px`, fontStyle: 'bold', color: '#d8d2c4', stroke: '#0a0806', strokeThickness: 5, resolution: resolutionOf(scene) })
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

interface BurstSpec {
  element: Element;
  x: number;
  y: number;
  from: number;
  reduced: boolean;
}

/** The element burst outlives the cinematic: one Graphics redrawn on `postupdate` until its clock runs out. */
function createBurst(scene: Phaser.Scene, tick: () => number): { start(b: BurstSpec): void; dispose(): void; shown(): SuperBurstState | undefined } {
  let burstG: Phaser.GameObjects.Graphics | undefined;
  let burstGlow: Phaser.GameObjects.Graphics | undefined;
  let burst: BurstSpec | undefined;
  let burstShown: SuperBurstState | undefined;
  const drawBurst = (): void => {
    burstG?.clear();
    burstGlow?.clear();
    burstShown = undefined;
    if (!burst) return;
    const age = tick() - burst.from;
    const b = superBurst(burst.element, burst.x, burst.y, age, burst.reduced);
    if (!b) {
      burst = undefined;
      scene.events.off('postupdate', drawBurst);
      return;
    }
    const g = (burstG ??= scene.add.graphics().setDepth(BURST_DEPTH));
    const glow = (burstGlow ??= scene.add.graphics().setDepth(BURST_DEPTH + 0.1));
    const pair = glowPair(g, glow);
    const color = mute(BURST_COLOR[burst.element], 0.75, 0.85);
    for (const p of b.paths) {
      // Grim look (grim-fx.ts): a faint layered fill, a smoky underlay and soft additive glow strokes, no bold outline or white line.
      if (p.fill) softFill(g, p.pts, color, b.alpha);
      softStroke(pair, toPts(p.pts), p.closed, color, b.alpha);
    }
    paintEmbers(glow, embers(burst.x, burst.y, BURST_REACH * burstRadius(age, burst.reduced), age, burst.reduced, 36, 11), color, b.alpha);
    burstShown = { element: burst.element, shape: BURST_SHAPE[burst.element], age, paths: b.paths.length };
  };
  return {
    start(b): void {
      scene.events.off('postupdate', drawBurst);
      burst = b;
      scene.events.on('postupdate', drawBurst);
    },
    dispose(): void {
      scene.events.off('postupdate', drawBurst);
      burstG?.destroy();
      burstG = undefined;
      burstGlow?.destroy();
      burstGlow = undefined;
      burst = undefined;
    },
    shown: () => burstShown,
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
function describeFighters(tracked: readonly { img: Phaser.GameObjects.Image; caster: boolean }[], v: { x: number; y: number; scale: number }): SuperState['fighters'] {
  const r1 = (n: number): number => Math.round(n * 10) / 10;
  return tracked.map(({ img, caster }) => {
    const d = drawnBox(img, { x: 0, y: 0, w: 0, h: 0 });
    return { x0: r1((d.x - v.x) / v.scale), x1: r1((d.x + d.w - v.x) / v.scale), top: r1((d.y - v.y) / v.scale), bottom: r1((d.y + d.h - v.y) / v.scale), caster };
  });
}

/** The caster's and every other visible hero's vertical span (screen px, swept over the cut) for the band row search. */
function collectFighters(scene: Phaser.Scene, caster: Phaser.GameObjects.Image, vb: { x: number; y: number; scale: number }, spy: number, zPeak: number, reducedMotion: boolean, scratch: { x: number; y: number; w: number; h: number }): { spans: Span[]; tracked: { img: Phaser.GameObjects.Image; caster: boolean }[] } {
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
function placeParts(parts: RunnerParts, v: { x: number; y: number; scale: number }, frame: SuperFrame, l: { dx: number; bandY: number; bandK: number; pcx: number; nameCx: number }): void {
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
function liftCrossed(spans: readonly Span[], tracked: readonly { img: Phaser.GameObjects.Image; caster: boolean }[], bandY: number, ext: number): { img: Phaser.GameObjects.Image; depth: number }[] {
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
function styleBand(parts: RunnerParts, caster: { element: Element }, img: Phaser.GameObjects.Image, superId: Parameters<typeof superName>[0], slot: BandSlot, side: number, portraitOn: boolean, avoid: Rect[]): { pcx: number; nameCx: number } {
  const k = slot.k;
  const ext = slot.ext;
  // Grim grade: the band is a dark, desaturated wash of the element colour (the element word below is the main cue).
  parts.band.setFillStyle(mute(ELEMENT_COLORS[caster.element], 0.45, 0.5)).setSize(SPAN, BAND_H * k);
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
function casterAnchor(scene: Phaser.Scene, img: Phaser.GameObjects.Image): { vb: { x: number; y: number; scale: number }; px: number; py: number; casterSide: -1 | 1 } {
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
function nameRect(name: Phaser.GameObjects.Text, cx: number, bandY: number, k: number): { x0: number; y0: number; x1: number; y1: number } {
  return { x0: cx - name.width / 2, y0: bandY - 26 * k - name.height / 2, x1: cx + name.width / 2, y1: bandY - 26 * k + name.height / 2 };
}

/** Shows every part (minus the portrait and glow when the band has no room for it) and publishes the cut band to the weather and number layers. */
function showBand(scene: Phaser.Scene, parts: RunnerParts, portraitOn: boolean, bandY: number, bandK: number): void {
  for (const o of Object.values(parts)) o.setVisible(true);
  if (!portraitOn) {
    parts.portrait.setVisible(false);
    parts.glow.setVisible(false);
  }
  scene.registry.set('tte.band', bandHidesWeather(bandY, bandK));
  setCutBand(scene.registry, { top: bandY - bandExt(bandK), bottom: bandY + bandExt(bandK) });
}

function createRunner(scene: Phaser.Scene, tick: () => number, paused: () => boolean): Runner {
  const res = (): number => resolutionOf(scene);
  const parts = createParts(scene);
  const all = Object.values(parts);
  const burstCtl = createBurst(scene, tick);
  bursts.set(scene, () => burstCtl.shown());
  for (const o of all) o.setVisible(false);
  const frame: SuperFrame = { dim: 0, bandAlpha: 0, slide: 0, zoom: 1 };
  let from = 0;
  let until = 0;
  let reduced = false;
  let side = 1;
  let px = 0;
  let py = 0;
  let bandY = BAND_HIGH_Y;
  let bandK = 1;
  let portraitOn = true;
  let nameCx = LOGICAL_WIDTH / 2;
  let pcx = PORTRAIT_X;
  let bandInfo: SuperState['band'] | undefined;
  let tracked: { img: Phaser.GameObjects.Image; caster: boolean }[] = [];
  const scratch = { x: 0, y: 0, w: 0, h: 0 };
  let lastTick = -1;
  let sub = 0;
  let lifted: Phaser.GameObjects.Image | undefined;
  /** Foes the band crosses are lifted over it too (undimmed, so the target stays readable); their depth is put back on stop. */
  let liftedFoes: { img: Phaser.GameObjects.Image; depth: number }[] = [];
  let running = false;

  /** Zooms the camera by `z` about (px, py) over the pan framing (arena-pan.ts; pinned it is viewport.ts `fitScene`). */
  const aim = (z: number): void => {
    applyCamera(scene, z, px, py);
  };
  /** Ends the cinematic; `live` is false when the scene is going away (Phaser then destroys the objects itself). */
  const stop = (live: boolean): void => {
    if (!running) return;
    running = false;
    scene.events.off('update', update);
    if (scene.registry.get('tte.band') === true) scene.registry.set('tte.band', false);
    setCutBand(scene.registry, undefined); // releases the rings and numbers the shock layer held back (shock-view.ts)
    if (live) {
      lifted?.setDepth(0);
      for (const f of liftedFoes) f.img.setDepth(f.depth);
      for (const o of all) o.setVisible(false);
      holdCamera(scene, false);
      aim(1);
    }
    lifted = undefined;
    liftedFoes = [];
  };
  function update(_time: number, delta: number): void {
    const t = tick();
    if (t >= until) {
      stop(true);
      return;
    }
    // Driven by the view tick (so it holds while paused and steps with e2e), smoothed between ticks by frame time.
    if (t !== lastTick) sub = 0;
    else if (!paused()) sub = Math.min(TICK_MS - 1, sub + delta);
    lastTick = t;
    superFrame((t - from) * TICK_MS + sub, (until - from) * TICK_MS, reduced, frame);
    const dx = frame.slide * LOGICAL_WIDTH * side;
    // Screen-space layout in 1280x720 units, mapped onto the visible window (identity while the camera is pinned).
    const v = viewBox(scene, frame.zoom, px, py);
    placeParts(parts, v, frame, { dx, bandY, bandK, pcx, nameCx });
    aim(frame.zoom);
  }
  const drop = (): void => {
    stop(false);
    burstCtl.dispose();
    bursts.delete(scene);
    runners.delete(scene);
    scene.events.off('shutdown', drop);
    scene.events.off('destroy', drop);
  };
  scene.events.once('shutdown', drop);
  scene.events.once('destroy', drop);

  return {
    start(caster, fromTick, untilTick, reducedMotion, superId): void {
      stop(true);
      from = fromTick;
      until = untilTick;
      reduced = reducedMotion;
      lastTick = -1;
      const img = caster.image;
      const { vb, casterSide, ...anchor } = casterAnchor(scene, img);
      px = anchor.px;
      py = anchor.py;
      // The band row: clear of every fighter's reach over the whole cut (zoom about the caster, the caster's depth dip).
      const zPeak = reducedMotion ? 1 : 1 + PUNCH_ZOOM;
      const spy = (py - vb.y) / vb.scale;
      const found = collectFighters(scene, img, vb, spy, zPeak, reducedMotion, scratch);
      const spans = found.spans;
      tracked = found.tracked;
      const avoid: Rect[] = [];
      const win = LANDSCAPE_WINDOW;
      const vh = Math.max(LOGICAL_HEIGHT, viewHeight(scene));
      // The dim covers the real view height (it is 720 high only on a 16:9 view).
      parts.dim.setSize(SPAN, vh);
      const slot = superBandSlot(spans, avoid, casterSide, win);
      bandY = slot.y;
      bandK = slot.k;
      portraitOn = slot.side !== 0;
      side = slot.side === 0 ? casterSide : slot.side;
      const ext = slot.ext;
      const laid = styleBand(parts, caster, img, superId, slot, side, portraitOn, avoid);
      pcx = laid.pcx;
      nameCx = laid.nameCx;
      const cs = spans[0];
      const crosses = cs !== undefined && slot.y + ext > cs.top && slot.y - ext < cs.bottom;
      bandInfo = { ...slot, portrait: portraitOn ? portraitRect(side, bandY, bandK) : null, name: nameRect(parts.name, nameCx, bandY, bandK), avoid, spans, window: win, viewHeight: vh };
      burstCtl.start({ element: caster.element, x: px, y: py, from: fromTick, reduced: reducedMotion });
      showBand(scene, parts, portraitOn, bandY, bandK);
      // Over the band, rules and glow (under the text) when the band must cross the caster; else just over the dim.
      liftedFoes = liftCrossed(spans, tracked, slot.y, ext);
      lifted = img.setDepth(crosses ? DIM_DEPTH + 2.9 : DIM_DEPTH + 1);
      running = true;
      holdCamera(scene, true);
      scene.events.on('update', update);
      update(0, 0);
    },
    state() {
      if (!running || !bandInfo) return undefined;
      const v = viewBox(scene, frame.zoom, px, py);
      const fighters = describeFighters(tracked, v);
      return { ...frame, name: parts.name.text, sub: parts.sub.text, nameAlpha: parts.name.alpha, subAlpha: parts.sub.alpha, camZoom: scene.cameras.main.zoom / res(), band: bandInfo, fighters };
    },
  };
}
