import type Phaser from 'phaser';
import type { Element } from '@core/index';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, resolutionOf, viewHeight } from '../boot/viewport';
import { applyCamera, holdCamera, viewBox } from './arena-pan';
import { PUNCH_ZOOM, TICK_MS, superFrame, type SuperFrame } from './super-cinematic';
import { createBurst, type SuperBurstState } from './super-burst-view';
import { BAND_HIGH_Y, LANDSCAPE_WINDOW, type BandSlot, type BandWindow, type Rect, type Span } from './super-band';
import { PORTRAIT_X, portraitRect } from './super-layout';
import { superBandSlot } from './super-slot';
import { BAND_KEY } from '../hud/banner-lanes';
import { setCutBand } from '../hud/cut-numbers';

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

import { DIM_DEPTH, SPAN, createParts, describeFighters, collectFighters, placeParts, liftCrossed, styleBand, casterAnchor, nameRect, showBand, type FighterBox } from './super-view-parts';
export { DIM_DEPTH, SUPER_TOP_DEPTH, bandFill, nameStrokePx, superName } from './super-view-parts';

/** The element burst: over the dim, under the lifted caster. */
const BURST_DEPTH = DIM_DEPTH + 0.5;
export type { SuperBurstState };

/** The caster's pooled character view (`FxTarget` in event-fx.ts): portrait texture and frame, lifted over the dim. */
export interface SuperCaster {
  readonly image: Phaser.GameObjects.Image;
  readonly element: Element;
}

/** Read-out for the test probe: the frame, the texts shown and the camera zoom over the fit zoom. */
type SuperState = SuperFrame & {
  readonly name: string;
  readonly sub: string;
  readonly camZoom: number;
  /** The band slot chosen at the start (core units; the name and portrait rects are at rest). */
  readonly band: BandSlot & { readonly portrait: Rect | null; readonly name: Rect; readonly avoid: readonly Rect[]; readonly spans: readonly Span[]; readonly window: BandWindow; readonly viewHeight: number };
  /** Every fighter's live drawn box in core units, through the cut's camera. */
  readonly fighters: readonly FighterBox[];
};

interface Runner {
  start(caster: SuperCaster, from: number, until: number, reduced: boolean, superId: number): void;
  cancel(): void;
  state(): SuperState | undefined;
}

const runners = new WeakMap<Phaser.Scene, Runner>();
const bursts = new WeakMap<Phaser.Scene, () => SuperBurstState | undefined>();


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

/** Takes the cinematic and its burst down at once (the super did not happen). */
export function cancelSuperCut(scene: Phaser.Scene): void {
  runners.get(scene)?.cancel();
}

/** The running cinematic's frame in `scene` (test probe), or undefined. */
export function superState(scene: Phaser.Scene): SuperState | undefined {
  return runners.get(scene)?.state();
}

function createRunner(scene: Phaser.Scene, tick: () => number, paused: () => boolean): Runner {
  const res = (): number => resolutionOf(scene);
  const parts = createParts(scene);
  const all = Object.values(parts);
  const burstCtl = createBurst(scene, tick, BURST_DEPTH);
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
    if (scene.registry.get(BAND_KEY) === true) scene.registry.set(BAND_KEY, false);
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
    if (t >= until) { stop(true); return; }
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
    cancel(): void { stop(true); burstCtl.stop(); },
    state() {
      if (!running || !bandInfo) return undefined;
      const v = viewBox(scene, frame.zoom, px, py);
      const fighters = describeFighters(tracked, v);
      return { ...frame, name: parts.name.text, sub: parts.sub.text, nameAlpha: parts.name.alpha, subAlpha: parts.sub.alpha, camZoom: scene.cameras.main.zoom / res(), band: bandInfo, fighters };
    },
  };
}
