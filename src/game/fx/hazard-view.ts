import { SERIF_FONT } from './fx-font';
import type { Announcement } from '../a11y/announcer';
import type Phaser from 'phaser';
import { EntityFlag, HAZARD_ACTIVE_TICKS, HAZARD_VIEW_STRIDE, arcadePlayfield, hazardWarnTicks, type RenderView } from '@core/index';
import { localSideOf, localTwoOf } from '../platform/local-side';
import { chevrons, edgeArrows, edgeChevron, rockChevrons, tideCountdown, vChevrons, type Gfx } from './hazard-marks';
import { foeOverlapAlpha, overlapsFighter } from './hazard-foe-overlap';
import {
  CHIP_FOE_LIFT, CHIP_FOE_PAD, CHIP_MIN_SCREEN_Y, EARTH_WARN, HAZARD_AVOID_SLOT, GALE_WARN, HAZARD_COLORS, HAZARD_LIGHTS, WARN_CORE, WARN_OUTLINE, chevronShift, chipAvoidRect, columnMarks, dangerGlyphAlpha, dustLook,
  earthPulse, edgeCues, hazardAnnouncement, hazardLabel, hazardWarnAlpha, impactFlash, publishAvoidSlot, warnProgress, type EdgeCue, type HazardMarker, type Mut,
} from './hazard-look';
import { resolutionOf, viewHeight, viewWidth } from '../boot/viewport';
import { HUD_AVOID_KEY, hudFrame, viewOfCamera, type HudRect } from '../hud/arcade-hud';

// Constants and pure helpers live in hazard-look.ts; re-exported so imports of this module stay unchanged.
export { DUST_TICKS, HAZARD_WORDS } from './hazard-look';
export {
  CHIP_FOE_LIFT, CHIP_FOE_PAD, CHIP_MIN_SCREEN_Y, EARTH_WARN, GALE_WARN, HAZARD_AVOID_SLOT, HAZARD_COLORS, HAZARD_LIGHTS, WARN_CORE, WARN_OUTLINE, chevronShift, chipAvoidRect, columnMarks, dangerGlyphAlpha,
  dustLook, earthPulse, edgeCues, hazardAnnouncement, hazardLabel, hazardWarnAlpha, impactFlash, publishAvoidSlot, warnProgress, type EdgeCue, type HazardMarker,
};

/**
 * Phaser side of the Arcade stage hazard (systems/arcade/hazard.ts; ideas/done/stage-selection-hazards.md), mounted in every Arcade
 * match (a lazy chunk): draws `RenderArcade.hazard`. Warning: a pulsing outline with a fill that firms up toward the strike (shape and motion
 * as well as colour) plus one countdown chip, drawn over the floor the player's feet can be hit on (`hazardReach`, wider than the sim box);
 * then the element's look (lava column, fallen rock, tide or gust chevrons). The column and rock hit once, so they fade from the strike on.
 * Reduced motion holds the pulse steady and stops the chevrons. One Graphics pair, one `postupdate` listener, removed with the scene.
 */
const CHIP_DEPTH = 40; // above the fighters, so one standing in the box never hides the word
const DEPTH = -0.65; // under the trap markers (-0.6) and the fighters
/** Corner radius of the rockfall ground mark: small, so its corners stay within about 7 px of the hit region's. */
export const ROCK_CORNER_PX = 16;

/** Eight compass steps (no trig) used for the rockfall dust puffs and debris. */
const DUST_DIRS: readonly (readonly [number, number])[] = [[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7]];

const states = new WeakMap<Phaser.Scene, () => readonly HazardMarker[]>();

/** The hazard drawn on the last frame (test probe: empty with none live), or undefined before the view mounts or after teardown. */
export function hazardState(arena: Phaser.Scene): readonly HazardMarker[] | undefined {
  return states.get(arena)?.();
}


/** Slides a chip (centre `cx`, size `w` by `h` at `cy`) sideways off any fighter rect, within `minX..maxX`; keeps `cx` if no side fits. Pure. */
export function chipClearX(cx: number, cy: number, w: number, h: number, rects: readonly { x: number; y: number; w: number; h: number }[], minX: number, maxX: number): number {
  const hit = (c: number): boolean => rects.some((r) => c + w / 2 > r.x && c - w / 2 < r.x + r.w && cy + h / 2 > r.y && cy - h / 2 < r.y + r.h);
  const cands = rects.flatMap((r) => [r.x - w / 2 - 6, r.x + r.w + w / 2 + 6]).sort((p, q) => Math.abs(p - cx) - Math.abs(q - cx));
  return hit(cx) ? (cands.find((c) => c >= minX && c <= maxX && !hit(c)) ?? cx) : cx;
}

/**
 * Lifts a chip (centre `cx`, size `w` by `h` at `cy`) above any fighter rect it covers, so the label never hides a head; when the lift would pass `minY`
 * (the HUD strip) it drops below the fighters instead, within `maxY`; keeps `cy` if neither fits. Pure.
 */
export function chipClearY(cx: number, cy: number, w: number, h: number, rects: readonly { x: number; y: number; w: number; h: number }[], minY: number, maxY: number): number {
  const hit = (c: number): boolean => rects.some((r) => cx + w / 2 > r.x && cx - w / 2 < r.x + r.w && c + h / 2 > r.y && c - h / 2 < r.y + r.h);
  if (!hit(cy)) return cy;
  const gap = 6;
  const cands = rects.flatMap((r) => [r.y - h / 2 - gap, r.y + r.h + h / 2 + gap]).sort((p, q) => Math.abs(p - cy) - Math.abs(q - cy));
  return cands.find((c) => c >= minY && c <= maxY && !hit(c)) ?? cy;
}

interface Box { readonly x: number; readonly y: number; readonly w: number; readonly h: number }

/**
 * Where a fighter of size `fighter` has its feet (bottom centre of its box) when the sim's box overlap with hazard `box` is true:
 * the box grown by half a fighter width to each side and a fighter height downward, cut to the walkable `field`. Pure.
 */
export function hazardReach(box: Box, fighter: { readonly w: number; readonly h: number }, field: Box): Box {
  const x = Math.max(field.x, box.x - fighter.w / 2);
  const y = Math.max(field.y, box.y);
  return { x, y, w: Math.min(field.x + field.w, box.x + box.w + fighter.w / 2) - x, h: Math.min(field.y + field.h, box.y + box.h + fighter.h) - y };
}

/** The box size of the fighter played at this screen (the larger edges of both with two players at it); zero with none standing. */
function ownSize(arena: Phaser.Scene, view: RenderView): { w: number; h: number } {
  const [two, side] = [localTwoOf(arena), localSideOf(arena)];
  const size = { w: 0, h: 0 };
  view.forEachCharacter((c) => {
    if ((c.flags & (EntityFlag.benched | EntityFlag.dead)) !== 0 || (!two && c.team !== side)) return;
    size.w = Math.max(size.w, c.w);
    size.h = Math.max(size.h, c.h);
  });
  return size;
}

/** The hazard box and the frame facts the per-phase drawers share. */
interface HazardDraw {
  readonly kind: number;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** Centre x of the sim box (`x`..`h` may be the wider reach, cut at a wall). */
  readonly mid: number;
  readonly dir: number;
  readonly tick: number;
  readonly reduced: boolean;
  readonly col: number;
  readonly alpha: number;
  /** A live fighter stands in the box: the marks over it fade (foeOverlapAlpha). */
  readonly onFighter: boolean;
}

/**
 * Rockfall warning (art-director): it lies on the ground, never over the fighter (depth): a hot amber-red patch with a dark rim over every
 * spot the feet can be hit on, pulsing 0.5..1 at about 2 Hz, and large falling-rock chevrons above the fighter's head (the sprite is taller
 * than the box, so 100 px above the box top). An inner outline grows with the countdown and meets the rim at the strike (time-to-impact cue).
 */
function drawRockWarning(arena: Phaser.Scene, g: Gfx, p: HazardDraw, pr: number): number {
  const { x, y, w, h, mid, tick, reduced, alpha } = p;
  const pa = earthPulse(tick, reduced);
  g.fillStyle(EARTH_WARN, 0.25 * pa).fillRoundedRect(x, y, w, h, ROCK_CORNER_PX);
  g.lineStyle(9, 0x0a0806, 0.7 * pa).strokeRoundedRect(x, y, w, h, ROCK_CORNER_PX);
  g.lineStyle(3, EARTH_WARN, pa).strokeRoundedRect(x, y, w, h, ROCK_CORNER_PX);
  const k = 0.25 + 0.75 * pr;
  const [iw, ih] = [w * k, h * k];
  for (const [lw, c, a] of [[6, 0x0a0806, 0.5 * pa], [2, EARTH_WARN, pa]] as const) g.lineStyle(lw, c, a).strokeRoundedRect(x + (w - iw) / 2, y + (h - ih) / 2, iw, ih, ROCK_CORNER_PX * k);
  const drawn = rockChevrons(g, mid, y - 100, w * 0.75, pa, reduced ? 0 : tick % 24);
  const cam = arena.cameras.main.worldView;
  for (const cue of edgeCues(cam, { x, y, w, h })) edgeChevron(g, cam, cue, EARTH_WARN, Math.max(alpha, 0.8));
  return drawn;
}

/** The warning telegraph (lane, lava or earth look) drawn into `g`/`glow`; returns the direction marks drawn. */
function drawWarning(arena: Phaser.Scene, g: Gfx, glow: Gfx, p: HazardDraw, warnLeft: number, warnTotal: number): number {
  const { kind, x, y, w, h, dir, tick, reduced, col, alpha, onFighter } = p;
  if (kind === 3) return drawRockWarning(arena, g, p, warnProgress(warnLeft, warnTotal));
  const lane = kind === 2 || kind === 4;
  const gale = kind === 4;
  let drawn: number;
  // A dark underlay then the muted element outline: reads on any floor. A full-field tide gets only its chevrons and edge bars.
  const light = HAZARD_LIGHTS[kind] ?? col;
  g.fillStyle(lane ? 0x0a0e14 : col, lane ? 0.14 * alpha : 0.12 * alpha).fillRect(x, y, w, h);
  if (lane) g.fillStyle(col, (gale ? GALE_WARN.fillAlpha : 0.3) * alpha).fillRect(x, y, w, h);
  const [underW, underA, lineW, lineA] = WARN_OUTLINE[kind] ?? WARN_OUTLINE[1] ?? [6, 0.5, 3, 1];
  g.lineStyle(underW, 0x0a0806, underA * alpha).strokeRect(x, y, w, h);
  // qa-r33: the gale's near-white outline and edge bars are the full-width rails that cut across fighters, so they fade to the chevron alpha.
  g.lineStyle(lineW, lane ? light : col, lineA * alpha).strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
  if (lane) {
    // Tide and gust (r20): bright edge bars, big edge arrows and the chevrons, all steady under reduced motion.
    g.fillStyle(light, (gale ? 0.2 : 0.6) * alpha).fillRect(x, y, w, gale ? 2 : 5).fillRect(x, y + h - (gale ? 2 : 5), w, gale ? 2 : 5);
    glow.fillStyle(light, (gale ? 0.04 : 0.08) * alpha).fillRect(x, y, w, h);
    tideCountdown(g, x, y, w, h, dir, warnProgress(warnLeft, warnTotal), light, alpha);
    const shift = chevronShift(tick, dir, 72, reduced);
    edgeArrows(g, x, y, w, h, dir, light, gale ? 0.75 * alpha : alpha, gale);
    drawn = chevrons(g, x, y, w, h, dir, shift, light, foeOverlapAlpha((gale ? GALE_WARN.chevronAlpha : 0.5) * alpha, onFighter), false);
  } else {
    // Fire warning (r21): the tint firms with the countdown, so it does not read as a thin outline on a busy floor.
    const pr = warnProgress(warnLeft, warnTotal);
    const core = WARN_CORE[kind] ?? 0xffffff;
    const ga = dangerGlyphAlpha(alpha);
    const va = foeOverlapAlpha(Math.min(1, ga * 1.1), onFighter);
    // The chevrons point up, so they scroll up (dir -1).
    const shift = chevronShift(tick, -1, 64, reduced);
    g.fillStyle(0x3a0c06, (0.3 + 0.3 * pr) * alpha).fillRect(x, y, w, h);
    // Dark rim under white-hot bars and two columns of rising chevrons: the lava lane reads as danger, not decoration.
    for (const [lw, c, a] of [[9, 0x0a0806, 0.5 * ga], [4, core, 0.9 * ga]] as const) g.lineStyle(lw, c, a).strokeRect(x + 4, y + 4, w - 8, h - 8);
    g.fillStyle(0x0a0806, 0.5 * alpha).fillRect(x + w / 2 - 6, y + 10, 12, h - 20);
    g.fillStyle(core, 0.9 * ga).fillRect(x + w / 2 - 4, y + h - 10 - (h - 20) * pr, 8, (h - 20) * pr);
    drawn = vChevrons(g, x + w * 0.25, y, h, true, shift, core, va) + vChevrons(g, x + w * 0.75, y, h, true, shift + 32, core, va);
    // A lane that runs off the camera edge: chevrons on the border point at the hidden part (steady, so safe under reduced motion).
    const cam = arena.cameras.main.worldView;
    for (const cue of edgeCues(cam, { x, y, w, h })) edgeChevron(g, cam, cue, core, Math.max(alpha, 0.8));
  }
  return drawn;
}


/** The strike look (lava column, fallen rock, tide or gust wash) drawn into `g`/`glow`; returns the direction marks drawn. */
function drawStrike(arena: Phaser.Scene, g: Gfx, glow: Gfx, p: HazardDraw): number {
  const { kind, x, y, w, h, dir, tick, reduced, col, alpha } = p;
  let drawn = 0;
  if (kind === 1) {
    // Lava column: a dark smoky body under a soft additive core.
    g.fillStyle(0x140805, 0.55 * alpha).fillRect(x, y, w, h);
    g.fillStyle(col, 0.5 * alpha).fillRect(x + 8, y, w - 16, h);
    glow.fillStyle(col, 0.35 * alpha).fillRect(x + w / 2 - 14, y, 28, h);
    // r20: a white-hot core and bright rim so the strip separates from the orange floor.
    g.fillStyle(0xfff0d8, 0.8 * alpha).fillRect(x + w / 2 - 9, y, 18, h);
    glow.fillStyle(0xffe2b0, 0.4 * alpha).fillRect(x + w / 2 - 22, y, 44, h);
    g.lineStyle(3, 0xfff0d8, 0.7 * alpha).strokeRect(x + 2, y + 2, w - 4, h - 4);
    g.lineStyle(5, 0x0a0806, 0.5 * alpha).strokeRect(x - 2, y - 2, w + 4, h + 4);
    // r30: as strong as the telegraph. Decorative only (outside the sim box): a wide heat bloom, ember tongues up the lane
    // (still under reduced motion) and a warm screen-edge tint, so the strike reads at a glance on phone too.
    glow.fillStyle(col, 0.14 * alpha).fillRect(x - 36, y - 10, w + 72, h + 20);
    const rise = reduced ? 0 : (tick * 3) % 90;
    for (let ey = y + h - rise; ey > y - 90; ey -= 90) {
      for (const [ex, er] of [[x + w * 0.25, 7], [x + w * 0.75, 6], [x + w * 0.5, 9]] as const) {
        const py = ey - ((ex * 7) % 40);
        if (py < y - 20 || py > y + h) continue;
        glow.fillStyle(0xffd890, 0.7 * alpha).fillCircle(ex, py, er);
        g.fillStyle(0x3a0c06, 0.6 * alpha).fillCircle(ex, py, er * 0.5);
      }
    }
    const cv = arena.cameras.main.worldView;
    glow.fillStyle(col, 0.06 * alpha).fillRect(cv.x, cv.y, cv.width, cv.height);
  } else if (kind === 3) {
    // Fallen rock: a dark slab with a muted face and a crack.
    g.fillStyle(0x0d0a07, 0.6 * alpha).fillRect(x, y, w, h);
    g.fillStyle(col, 0.75 * alpha).fillRect(x + 10, y + 10, w - 20, h - 20);
    g.lineStyle(3, 0x0d0a07, 0.7 * alpha).lineBetween(x + w * 0.3, y + 12, x + w * 0.5, y + h * 0.55).lineBetween(x + w * 0.5, y + h * 0.55, x + w * 0.42, y + h - 12);
  } else {
    // Tide and gust (r19): a darker body, bright edge bars, an additive wash and luminous chevrons with a dark halo.
    const light = HAZARD_LIGHTS[kind] ?? 0xffffff;
    g.fillStyle(0x0a0e14, 0.16 * alpha).fillRect(x, y, w, h);
    g.fillStyle(col, 0.22 * alpha).fillRect(x, y, w, h);
    // qa-r32: the gale's light is near-white, so its lane edges are thin and dim (a hard white line crossed the fighters); the tide keeps its brighter bars.
    const edge = kind === 4 ? 2 : 3;
    g.fillStyle(light, (kind === 4 ? 0.22 : 0.4) * alpha).fillRect(x, y, w, edge).fillRect(x, y + h - edge, w, edge);
    glow.fillStyle(light, (kind === 4 ? 0.06 : 0.1) * alpha).fillRect(x, y, w, h);
    // r30/r31: quiet chevrons (alpha 0.22, no streaks, no halo) and a thin edge bar, so a full-field tide reads as one wash behind the fighters, not a grid over them.
    drawn = chevrons(g, x, y, w, h, dir, chevronShift(tick, dir, 72, reduced), light, 0.22 * alpha, false);
  }
  return drawn;
}


/** The rockfall impact dust (ring, puffs, debris) at the box, fading with `dust.alpha`. */
function drawDust(g: Gfx, glow: Gfx, p: Box, dust: NonNullable<ReturnType<typeof dustLook>>): void {
  const { x, y, w, h } = p;
  // Rockfall impact: an expanding dust ring on the ground, soft puffs rolling out and angular debris thrown up (still, only fading, under reduced motion).
  const cx = x + w / 2;
  const cy = y + h / 2;
  const rx = (w * 0.5 + 40) * (0.35 + 0.65 * dust.t);
  const ry = (h * 0.28 + 16) * (0.35 + 0.65 * dust.t);
  g.fillStyle(0x6a5236, 0.3 * dust.alpha).fillEllipse(cx, y + h - 6, rx * 2, ry * 2);
  g.lineStyle(6, 0x3a2c1e, 0.55 * dust.alpha).strokeEllipse(cx, y + h - 6, rx * 2, ry * 2);
  g.lineStyle(3, 0xf4e8c8, 0.9 * dust.alpha).strokeEllipse(cx, y + h - 6, rx * 2, ry * 2);
  for (let i = 0; i < 8; i++) {
    const [dx = 0, dy = 0] = DUST_DIRS[i] ?? [];
    const spread = (0.4 + 0.6 * dust.t) * (w * 0.5 + 30);
    const px = cx + dx * spread;
    const py = y + h - 10 + dy * 14 * dust.t;
    g.fillStyle(0x8a7050, 0.38 * dust.alpha).fillCircle(px, py, 18 + 16 * dust.t);
    const lift = (1 - (2 * dust.t - 1) * (2 * dust.t - 1)) * (48 + (i % 3) * 20);
    const dxp = cx + dx * (24 + 90 * dust.t) * (1 + (i % 2) * 0.3);
    const dyp = cy - lift * (i % 2 === 0 ? 1 : 0.6);
    const sz = 11 + (i % 3) * 5;
    g.fillStyle(0x3a2c1e, dust.alpha).fillTriangle(dxp - sz, dyp + sz, dxp + sz, dyp + sz * 0.6, dxp - sz * 0.2, dyp - sz);
    g.fillStyle(0xb08a5a, dust.alpha).fillTriangle(dxp - sz * 0.5, dyp + sz * 0.5, dxp + sz * 0.5, dyp + sz * 0.3, dxp - sz * 0.1, dyp - sz * 0.6);
  }
  glow.fillStyle(0xf0e4c8, 0.18 * dust.alpha).fillCircle(cx, cy, Math.min(w, h) * 0.45);
}


export function mountHazardView(arena: Phaser.Scene, view: RenderView, reduceMotion: () => boolean, say: (a: Announcement) => void): void {
  let parts: { g: Gfx; glow: Gfx } | undefined;
  let markers: HazardMarker[] = [];
  let chipProbe: HazardMarker['chip'];
  let announcedKind = 0;
  let strikeTick = -1000;
  let wasWarn = false;
  /** The fallen rock's box while its dust may outlive the hazard (DUST_TICKS is longer than the active ticks). */
  let rock: Box | undefined;
  const announce = (kind: number): void => {
    say({ key: `hazard${String(kind)}`, text: hazardAnnouncement(kind), important: false });
  };

  let text: Phaser.GameObjects.Text | undefined;
  const mut = (): Mut => ({ x: 0, y: 0, w: 0, h: 0 });
  const [avoidRect, avoidFrom, avoidTo] = [mut(), mut(), mut()];
  const avoid = (rect: HudRect | undefined): void => {
    const all = arena.registry.get(HUD_AVOID_KEY) as HudRect[][] | undefined;
    if (all) publishAvoidSlot(all, HAZARD_AVOID_SLOT, rect);
    else if (rect) arena.registry.set(HUD_AVOID_KEY, [[], [rect]]);
  };
  /** The warning chip: the hazard word and seconds left, centred just above the box but kept inside the camera view (empty text hides it). */
  const chip = (label: string, x: number, y: number, w: number, alpha: number): void => {
    if (label === '' && !text) return;
    text ??= arena.add
      .text(0, 0, '', { fontFamily: SERIF_FONT, fontSize: '26px', fontStyle: 'bold', color: '#f4ead2', stroke: '#0a0806', strokeThickness: 5, backgroundColor: '#0a0806c0', padding: { x: 10, y: 4 }, resolution: resolutionOf(arena) })
      .setOrigin(0.5, 0.5)
      .setDepth(CHIP_DEPTH);
    text.setVisible(label !== '');
    if (label === '') { chipProbe = undefined; avoid(undefined); return; }
    const v = arena.cameras.main.worldView;
    text.setText(label).setAlpha(Math.max(0.85, alpha));
    const cx = Math.min(v.x + v.width - text.width / 2 - 8, Math.max(v.x + text.width / 2 + 8, x + w / 2));
    // Camera zoom includes the render resolution (the arena's own framing zoom is zoom / resolution); the HUD strip is in logical px.
    const zoom = (arena.cameras.main.zoom || 1) / (resolutionOf(arena) || 1);
    const cy = Math.min(v.y + v.height - 24, Math.max(v.y + CHIP_MIN_SCREEN_Y / zoom, y - 24));
    const boxes: { x: number; y: number; w: number; h: number }[] = [];
    view.forEachCharacter((c) => { if ((c.flags & (EntityFlag.benched | EntityFlag.dead)) === 0) boxes.push({ x: c.x - CHIP_FOE_PAD, y: c.y - CHIP_FOE_LIFT, w: c.w + 2 * CHIP_FOE_PAD, h: c.h + CHIP_FOE_LIFT }); });
    const cyFree = chipClearY(cx, cy, text.displayWidth, text.displayHeight, boxes, v.y + CHIP_MIN_SCREEN_Y / zoom, v.y + v.height - 24);
    const cxFree = chipClearX(cx, cyFree, text.displayWidth, text.displayHeight, boxes, v.x + text.width / 2 + 8, v.x + v.width - text.width / 2 - 8);
    text.setPosition(cxFree, cyFree);
    chipProbe = { rect: { x: cxFree - text.displayWidth / 2, y: cyFree - text.displayHeight / 2, w: text.displayWidth, h: text.displayHeight }, foes: boxes };
    avoid(chipAvoidRect(cxFree, cyFree, text.displayWidth, text.displayHeight, viewOfCamera(arena.cameras.main, avoidFrom), hudFrame(viewWidth(arena), avoidTo, viewHeight(arena)), avoidRect));
  };

  const draw = (): void => {
    const ar = view.arcade();
    if (!ar) return;
    parts ??= { g: arena.add.graphics().setDepth(DEPTH), glow: arena.add.graphics().setDepth(DEPTH + 0.01).setBlendMode(1) };
    const g = parts.g.clear();
    const glow = parts.glow.clear();
    markers = [];
    const [kind = 0, x = 0, y = 0, w = 0, h = 0, dir = 0, warnLeft = 0, endLeft = 0] = ar.hazard.slice(0, HAZARD_VIEW_STRIDE);
    if (kind === 0) {
      chip('', 0, 0, 0, 0);
      announcedKind = 0;
      const tail = rock ? dustLook(view.tick - strikeTick, reduceMotion()) : null;
      if (rock && tail) drawDust(g, glow, rock, tail);
      else rock = undefined;
      return;
    }
    if (warnLeft > 0 && announcedKind !== kind) {
      announcedKind = kind;
      announce(kind);
    }
    const box = { x, y, w, h };
    // Where it hurts: the warning (and the gust while it pushes) covers every spot the feet can be caught on.
    const reach = hazardReach(box, ownSize(arena, view), arcadePlayfield());
    const look = warnLeft > 0 || kind === 2 || kind === 4 ? reach : box;
    const [reduced, onFighter] = [reduceMotion(), overlapsFighter((fn) => { view.forEachCharacter(fn); }, (f) => (f & (EntityFlag.benched | EntityFlag.dead)) === 0, look)];
    const col = HAZARD_COLORS[kind] ?? 0xffffff;
    const tick = view.tick;
    const base = { kind, ...look, mid: x + w / 2, dir, tick, reduced, col, onFighter };
    let alpha: number, drawn: number;
    // True on the first frame of the strike only: a paused or held tick redraws many times.
    const struck = wasWarn && warnLeft <= 0;
    if (struck) strikeTick = tick;
    wasWarn = warnLeft > 0;
    if (warnLeft > 0) {
      // The kind's own warning time: a longer warning cut off earlier, or a first draw mid-warning, never skews the countdown.
      const warnTotal = hazardWarnTicks(kind);
      alpha = hazardWarnAlpha(warnLeft, warnTotal, tick, reduced);
      drawn = drawWarning(arena, g, glow, { ...base, alpha }, warnLeft, warnTotal);
    } else {
      // Fire and earth hit on the strike tick only, so their look fades from there; tide and gust push until the end.
      alpha = kind === 1 || kind === 3 ? Math.min(1, endLeft / (HAZARD_ACTIVE_TICKS[kind] ?? 1)) : Math.min(1, endLeft / 10 + 0.3);
      drawn = drawStrike(arena, g, glow, { ...base, alpha });
    }
    const flash = warnLeft > 0 ? 0 : impactFlash(tick - strikeTick);
    // The strike flash is an outline plus a soft round burst (never a filled box: a pale rectangle round the fighter read as a render bug).
    if (flash > 0) {
      glow.lineStyle(kind === 4 ? 2 : 6, 0xffffff, kind === 4 ? flash * 0.15 : flash);
      if (kind === 3) glow.strokeRoundedRect(reach.x, reach.y, reach.w, reach.h, ROCK_CORNER_PX);
      else glow.strokeRect(reach.x, reach.y, reach.w, reach.h);
      if (kind === 3) glow.fillStyle(0xf0e4c8, flash * 0.5).fillCircle(x + w / 2, y + h / 2, Math.min(w, h) * 0.3);
    }
    const dust = kind === 3 && warnLeft <= 0 ? dustLook(tick - strikeTick, reduced) : null;
    if (dust) drawDust(g, glow, box, dust);
    rock = kind === 3 && warnLeft <= 0 ? box : undefined;
    if (kind === 3 && struck && !reduced) arena.cameras.main.shake(140, 0.004);
    // The rockfall chip rides the stage-edge band like RIPTIDE and GUST (the clamp), so it never covers the ground marks.
    chip(warnLeft > 0 ? hazardLabel(kind, warnLeft) : '', x, kind === 3 ? -1e6 : y, w, alpha);
    markers.push({ kind, phase: warnLeft > 0 ? 'warn' : 'active', x, y, w, h, dir, alpha, chevrons: drawn, label: warnLeft > 0 ? hazardLabel(kind, warnLeft) : '', chip: chipProbe });
  };

  const off = (): void => {
    arena.events.off('postupdate', draw).off('shutdown', off).off('destroy', off);
    states.delete(arena);
    parts?.g.destroy();
    parts?.glow.destroy();
    text?.destroy();
    text = undefined;
    avoid(undefined);
    parts = undefined;
  };
  arena.events.on('postupdate', draw);
  arena.events.once('shutdown', off).once('destroy', off);
  states.set(arena, () => markers);
}
