import type Phaser from 'phaser';
import type { RenderView } from '@core/index';
import { resolutionOf, viewHeight, viewWidth } from '../boot/viewport';
import { ceilUnderChip, createBench, POP_NEAR_X, POP_NEAR_Y, POP_NUMBER_CLEAR_PX, popCeil, popLaneLift, type LivePop } from './pop-lanes';
import { type Box, clearAbove, dropBelow, easeTo, easeUp, overlapsAny, slideClear } from './defence-callouts';
import { styleCombatText } from '../hud/combat-text';
import {
  CALLOUT_RECTS_KEY, CHIP_RECTS_KEY, HUD_AVOID_KEY, NUMBER_BANNER_ALPHA, NUMBER_MARGIN, NUMBER_MAX_SLIDE, NUMBER_POP_GAP, POP_RECTS_KEY, hudFrame, projectToHud, viewOfCamera, type HudRect,
} from '../hud/arcade-hud';
import { POP_TICKS, popAlpha, popRise, progress } from './defence-fx';

/** Pops over the super dim (5), like the hit sparks (10). */
const POP_DEPTH = 9;
const POP_PX = 30;
/** No pop rects (never mutated; the registry's own array is only read). */
const NO_RECTS: readonly HudRect[] = [];
export const POP_POOL = 4;
const HIDDEN = Number.NEGATIVE_INFINITY;

/** The call-out words of the defence view: the pooled Texts, their placement clear of the HUD, and the published call-out rects. */
export interface PopBoard {
  /** Pops `word` over a fighter whose drawn head top is `top`, centred on `x`. `clock` is the view time. */
  spawn(x: number, top: number, word: string, color: number, flat: boolean, clock: number): void;
  /** Places the visible call-outs for this frame (`clock` is the view time, `delta` the frame time). */
  place(clock: number, delta: number): void;
  /** A new round: drops every pop. */
  reset(): void;
  /** Publishes the visible call-out rects (world px) so the HUD's damage numbers move clear of them. */
  publish(): void;
  /** The words visible now (test probe). */
  words(): string[];
  /** Destroys the Texts and withdraws the published rects. */
  destroy(): void;
}

/** Per-board placement state: the typed per-pop arrays plus the per-frame camera/HUD scratch, reused so placement allocates nothing. */
interface PlaceState {
  texts: Phaser.GameObjects.Text[];
  /** Pops: x, y, from, flat per text. */
  popData: Float64Array;
  /** Per text: the TARGET lift (px), a ratchet that never drops while the call-out lives; `shownLift` is what is drawn, eased toward it. */
  lift: Float64Array;
  shownLift: Float64Array;
  /** The target x it slides to (NaN = not slid) and the drawn x. */
  slideX: Float64Array;
  shownX: Float64Array;
  /** The bottom (NaN = none) it was dropped to under an obstacle when no room was left above (a ratchet too), the drawn head top, and 0 until the first visible frame. */
  dropY: Float64Array;
  headTop: Float64Array;
  held: Uint8Array;
  obst: Box[];
  coBox: Box[];
  camView: { x: number; y: number; w: number; h: number };
  hudView: { x: number; y: number; w: number; h: number };
  hudPt: { x: number; y: number };
  bench: ReturnType<typeof createBench>;
  chips: readonly (readonly HudRect[])[] | undefined;
  avoid: readonly (readonly HudRect[])[] | undefined;
  // Per-frame values set by place().
  placed: number;
  nObst: number;
  s: number;
  proj: boolean;
  xLo: number;
  xHi: number;
  isReduced: boolean;
  delta: number;
  clampX(x: number, hw: number): number;
  ceilAt(cx: number, halfW: number, h: number, start: number): number;
}

function newPlaceState(): PlaceState {
  const c: PlaceState = {
    texts: [],
    popData: new Float64Array(POP_POOL * 4).fill(HIDDEN),
    lift: new Float64Array(POP_POOL),
    shownLift: new Float64Array(POP_POOL),
    slideX: new Float64Array(POP_POOL).fill(Number.NaN),
    shownX: new Float64Array(POP_POOL).fill(Number.NaN),
    dropY: new Float64Array(POP_POOL).fill(Number.NaN),
    headTop: new Float64Array(POP_POOL),
    held: new Uint8Array(POP_POOL),
    obst: [],
    coBox: Array.from({ length: POP_POOL }, () => ({ x: 0, y: 0, w: 0, h: 0 })),
    camView: { x: 0, y: 0, w: 1, h: 1 },
    hudView: { x: 0, y: 0, w: 1, h: 1 },
    hudPt: { x: 0, y: 0 },
    bench: createBench(), // the bench row under the scrim is a ceiling obstacle too
    chips: undefined,
    avoid: undefined,
    placed: 0,
    nObst: 0,
    s: 1,
    proj: false,
    xLo: 0,
    xHi: 0,
    isReduced: false,
    delta: 0,
    clampX: (x, hw) => (c.proj ? Math.min(Math.max(x, c.xLo + hw), c.xHi - hw) : x),
    // World y of the lowest line a call-out centred on cx (starting with its bottom at world y `start`) may reach: the HUD
    // ceiling (scrim, status chips and the time-of-day chip) mapped back to the world.
    ceilAt: (cx, halfW, h, start) => {
      const at = projectToHud(cx, start, c.camView, c.hudView, c.hudPt);
      const hx = at.x;
      const x0 = hx - halfW / c.s;
      const x1 = hx + halfW / c.s;
      const top = Math.max(popCeil(c.chips, x0, x1), c.bench.ceil(x0, x1));
      return projectToHud(hx, ceilUnderChip(top, c.avoid, x0, x1, at.y, h / c.s), c.hudView, c.camView, c.hudPt).y;
    },
  };
  return c;
}

/** Places pop `i` (its Text `t0`, progress `p` < 1): lift, slide, drop, ease, dim; then adds its box to the obstacles. */
function placeOne(c: PlaceState, i: number, t0: Phaser.GameObjects.Text, p: number): void {
  const storedX = c.popData[i * 4] ?? 0;
  const storedY = c.popData[i * 4 + 1] ?? 0;
  const natural = storedY - popRise(p, c.popData[i * 4 + 3] === 1);
  const halfW = t0.displayWidth / 2;
  const h = t0.displayHeight;
  const first = c.held[i] === 0;
  const hold = c.isReduced && !first;
  const snap = c.isReduced || first;
  const slid = c.slideX[i] ?? Number.NaN;
  const dropped = c.dropY[i] ?? Number.NaN;
  let cx = storedX; // the drawn x
  let bottom: number; // the drawn bottom
  let tx = storedX; // the target x and bottom: what the others avoid and what is judged for overlap
  let tb: number;
  if (hold) {
    const sx = c.shownX[i] ?? Number.NaN;
    cx = Number.isFinite(sx) ? c.clampX(sx, halfW) : storedX;
    bottom = Number.isFinite(dropped) ? dropped : natural - (c.shownLift[i] ?? 0);
    if (c.proj) bottom = Math.max(bottom, c.ceilAt(cx, halfW, h, storedY) + h);
    tx = cx;
    tb = bottom;
  } else {
    // A younger call-out stays a lane above an older one that was lifted.
    let lf = c.lift[i] ?? 0;
    for (let j = 0; j < POP_POOL; j++) {
      if (j === i || (c.placed & (1 << j)) === 0 || !c.texts[j]?.visible) continue;
      if (Math.abs((c.popData[j * 4] ?? 0) - storedX) < POP_NEAR_X && Math.abs((c.popData[j * 4 + 1] ?? 0) - storedY) < POP_NEAR_Y) lf = Math.max(lf, c.lift[j] ?? 0);
    }
    if (c.proj && Number.isFinite(slid)) tx = c.clampX(slid, halfW);
    if (Number.isFinite(dropped)) tb = dropped;
    else {
      tb = clearAbove(tx, natural - lf, halfW, h, c.obst, NUMBER_POP_GAP);
      c.lift[i] = natural - tb;
      if (c.proj) {
        tb = Math.max(tb, c.ceilAt(tx, halfW, h, storedY) + h);
        if (overlapsAny(tx, tb, halfW, h, c.obst, NUMBER_POP_GAP)) {
          const nx = slideClear(tx, tb, halfW, h, c.obst, NUMBER_POP_GAP, c.xLo, c.xHi, NUMBER_MAX_SLIDE * c.s, c.camView.x + c.camView.w / 2, storedX);
          if (nx !== tx) {
            c.slideX[i] = tx = nx;
            tb = Math.max(clearAbove(tx, natural - lf, halfW, h, c.obst, NUMBER_POP_GAP), c.ceilAt(tx, halfW, h, storedY) + h);
          }
        }
        if (overlapsAny(tx, tb, halfW, h, c.obst, NUMBER_POP_GAP)) {
          const nb = dropBelow(tx, tb, halfW, h, c.obst, NUMBER_POP_GAP, c.headTop[i] ?? tb);
          if (nb !== tb) c.dropY[i] = tb = nb;
        }
      }
    }
    // Drawn: the lift and the slide ease toward their targets; a drop is instant (down moves do not ease).
    const sl = easeUp(c.shownLift[i] ?? 0, c.lift[i] ?? 0, c.delta, snap);
    c.shownLift[i] = sl;
    bottom = Number.isFinite(c.dropY[i]) ? tb : natural - sl;
    if (c.proj && Number.isFinite(c.slideX[i])) {
      const sx = c.shownX[i] ?? Number.NaN;
      c.shownX[i] = easeTo(Number.isFinite(sx) ? sx : storedX, tx, c.delta, snap);
      cx = c.clampX(c.shownX[i] ?? tx, halfW);
    }
    if (c.proj) bottom = Math.max(bottom, c.ceilAt(cx, halfW, h, storedY) + h);
  }
  c.held[i] = 1;
  const dim = overlapsAny(tx, tb, halfW, h, c.obst, NUMBER_POP_GAP);
  const box = c.coBox[i] as Box;
  box.x = tx - halfW;
  box.y = tb - h;
  box.w = 2 * halfW;
  box.h = h;
  c.obst[c.nObst++] = box;
  t0.setPosition(cx, bottom).setAlpha(dim ? Math.min(popAlpha(p), NUMBER_BANNER_ALPHA) : popAlpha(p));
}

/** Per-frame setup of the placement scratch: reduced flag, projection, HUD/camera views, chips, bench and the starting obstacles. */
function beginFrame(c: PlaceState, scene: Phaser.Scene, view: RenderView, reduced: () => boolean, delta: number): void {
  const reg = scene.registry as Phaser.Data.DataManager | undefined;
  const pops = (reg?.get(POP_RECTS_KEY) as readonly HudRect[] | undefined) ?? NO_RECTS;
  const cam = (scene.cameras as Phaser.Cameras.Scene2D.CameraManager | undefined)?.main;
  const vw = viewWidth(scene);
  const vh = viewHeight(scene);
  c.isReduced = reduced();
  c.delta = delta;
  c.proj = cam !== undefined && Number.isFinite(vw) && Number.isFinite(vh);
  c.xLo = 0;
  c.xHi = 0;
  c.chips = undefined;
  c.avoid = undefined;
  if (c.proj && cam !== undefined) {
    viewOfCamera(cam, c.camView);
    hudFrame(vw, c.hudView, vh);
    c.s = c.camView.w / c.hudView.w; // world px per HUD px
    c.xLo = c.camView.x + NUMBER_MARGIN * c.s;
    c.xHi = c.camView.x + c.camView.w - NUMBER_MARGIN * c.s;
    c.chips = reg?.get(CHIP_RECTS_KEY) as (readonly (readonly HudRect[])[]) | undefined;
    c.avoid = reg?.get(HUD_AVOID_KEY) as (readonly (readonly HudRect[])[]) | undefined;
    c.bench.refresh((cb) => { view.forEachCharacter(cb); });
  }
  c.nObst = pops.length;
  for (let k = 0; k < c.nObst; k++) c.obst[k] = pops[k] as Box;
  c.placed = 0;
}

/** Writes the visible call-outs' rects (world px) into `rects`, trimming it to their count. */
function fillCalloutRects(texts: Phaser.GameObjects.Text[], rects: { x: number; y: number; w: number; h: number }[]): void {
  let k = 0;
  for (const t of texts) {
    if (!t.visible || t.alpha <= 0.05) continue;
    const r = rects[k] ?? { x: 0, y: 0, w: 0, h: 0 };
    rects[k++] = r;
    r.x = t.x - t.displayWidth * t.originX;
    r.y = t.y - t.displayHeight * t.originY;
    r.w = t.displayWidth;
    r.h = t.displayHeight;
  }
  rects.length = k;
}

/** `reduced()` is read on every placement (the view refreshes it once a second). */
export function createPopBoard(scene: Phaser.Scene, view: RenderView, reduced: () => boolean): PopBoard {
  const c = newPlaceState();
  const texts = c.texts;
  // Call-out rects in WORLD px (one reused array under CALLOUT_RECTS_KEY), so the HUD's damage numbers move clear of the words.
  let calloutRects: { x: number; y: number; w: number; h: number }[] | undefined;
  const publish = (): void => {
    const reg = scene.registry as Phaser.Data.DataManager | undefined;
    if (!reg) return;
    if (!calloutRects) reg.set(CALLOUT_RECTS_KEY, (calloutRects = []));
    fillCalloutRects(texts, calloutRects);
  };
  const { popData, lift, shownLift, slideX, shownX, dropY, headTop, held } = c;
  const resetEased = (i: number): void => {
    lift[i] = 0;
    shownLift[i] = 0;
    slideX[i] = Number.NaN;
    shownX[i] = Number.NaN;
    dropY[i] = Number.NaN;
    held[i] = 0;
  };

  function text(slot: number): Phaser.GameObjects.Text {
    let t = texts[slot];
    if (!t) {
      t = scene.add
        .text(0, 0, '', {
          fontSize: `${String(POP_PX)}px`, fontStyle: 'bold', resolution: resolutionOf(scene),
        })
        .setOrigin(0.5, 1)
        .setDepth(POP_DEPTH)
        .setVisible(false);
      texts[slot] = t;
    }
    return t;
  }

  const spawn = (x: number, top: number, word: string, color: number, flat: boolean, clock: number): void => {
    const live: LivePop[] = [];
    for (let i = 0; i < POP_POOL; i++) if (texts[i]?.visible) live.push({ x: popData[i * 4] ?? 0, y: popData[i * 4 + 1] ?? 0 });
    const base = top - 4 - POP_NUMBER_CLEAR_PX;
    let slot = 0;
    for (let i = 1; i < POP_POOL; i++) if ((popData[i * 4 + 2] ?? 0) < (popData[slot * 4 + 2] ?? 0)) slot = i;
    const t = text(slot);
    styleCombatText(t.setText(word), 'call', `#${color.toString(16).padStart(6, '0')}`).setVisible(true);
    popData[slot * 4] = x;
    popData[slot * 4 + 1] = base - popLaneLift(live, x, base);
    resetEased(slot);
    headTop[slot] = top;
    popData[slot * 4 + 2] = clock;
    popData[slot * 4 + 3] = flat ? 1 : 0;
  };

  /**
   * Places the visible call-outs, oldest first. Each placed call-out joins the obstacles (the white pops plus the call-outs before it),
   * so pinned ones avoid each other. Target position: up the stored lane, lifted clear of the obstacles (never dropping back while
   * one lives), under the scrim and the status chips, slid sideways where the ceiling leaves no room, else dropped under the obstacle
   * (never lower than the head top), else dimmed while it still overlaps. The drawn position eases to the target over about 105 ms
   * (`delta` is the frame time, so it keeps moving in hit-stop); the hard ceiling applies after the ease. A spawn frame snaps, and with
   * reduced motion the placement is made once on the first visible frame and then held: only the ceiling can move it (camera pan),
   * a later gold number never does, it dims the call-out while they overlap.
   */
  function place(clock: number, delta: number): void {
    beginFrame(c, scene, view, reduced, delta);
    for (let n = 0; n < POP_POOL; n++) {
      let i = -1;
      let oldest = Infinity;
      for (let k = 0; k < POP_POOL; k++) {
        const from = c.popData[k * 4 + 2] ?? 0;
        if ((c.placed & (1 << k)) === 0 && c.texts[k]?.visible && from < oldest) {
          oldest = from;
          i = k;
        }
      }
      const t0 = c.texts[i];
      if (!t0) break;
      c.placed |= 1 << i;
      const p = progress(clock, oldest, POP_TICKS);
      if (p >= 1) {
        t0.setVisible(false);
        continue;
      }
      c.obst.length = c.nObst;
      placeOne(c, i, t0, p);
    }
  }

  return {
    spawn,
    place,
    reset(): void {
      for (let i = 0; i < POP_POOL; i++) {
        popData[i * 4 + 2] = HIDDEN;
        resetEased(i);
        texts[i]?.setVisible(false);
      }
    },
    publish,
    words(): string[] {
      const out: string[] = [];
      for (const t of texts) if (t.visible) out.push(t.text);
      return out;
    },
    destroy(): void {
      for (const t of texts) t.destroy();
      texts.length = 0;
      if (calloutRects) (scene.registry as Phaser.Data.DataManager | undefined)?.remove(CALLOUT_RECTS_KEY);
      calloutRects = undefined;
    },
  };
}
