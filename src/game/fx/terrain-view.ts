import type Phaser from 'phaser';
import { cameraSpan, chipCovered, onGem, publishAvoid } from './terrain-view-util';
import { EntityFlag, RoundPhase, type RenderCharacter, type RenderView, type SimEvent } from '@core/index';
import type { Announcement } from '../a11y/announcer';
import {
  addSpark, chipProbe, createSparkPool, destroyParts, drawBackdrops, drawSparks, hasVoidFighter, layoutChanged, createBadge, makeTerrainParts, mountLayers, scanEvents, sizeTerrainTexts, type EventClocks,
} from './terrain-view-frame';
import { hex } from './color-css';
import { LABEL_COLOR, icon } from './terrain-chip-icons';
import { createChipArrays, placeChipsIn, type ChipArrays } from './terrain-view-chips';
import { drawBadgeArt, drawFloorArt, paintChip, type TerrainParts } from './terrain-view-draw';
import { mountFloorLight } from './floor-light';
import { mountStageNoise } from './stage-noise';
import { FLOOR_OVERHANG_H } from './arena-camera';
import { paintParticles } from './terrain-particle-paint';
import {
  ARENA_H, ARENA_W, CHIP_DEPTH, CHIP_GAP, FIELD_BOTTOM_Y, FIELD_MID_Y, FIELD_TOP_Y,
  LABEL_DEPTH, labelHintAlpha, type TerrainPrefs, type TerrainState,
} from './terrain-view-consts';
import { visualBox, type Box } from '../views/hero-scale';
import { arcadeBodyScale } from '../views/display-scale';
import { cutUp } from '../hud/banner-lanes';
import { eventsFor, localSideOf, localTwoOf } from '../platform/local-side';
import {
  GUST_COLOR, GUST_TICKS, MAX_GUSTS, MAX_PATCHES, PATCH_COLORS, PATCH_WORDS, TICK_MS,
  TerrainFx, chipLayout, chipOwner, glowAlpha, patchAlpha, progress, type Particle,
} from './terrain-fx';

/**
 * Phaser side of the Arcade terrain view (WP-arcade-terrain-view, FUN-DESIGN 2.15 and section 3). The Arena mounts it in
 * every Arcade match (its own lazy chunk `terrain-view`, vite.config.ts, so Classic never downloads it) and feeds it each
 * tick's events. In the Arena, from `RenderArcade.stage` and its patches: a randomised tile floor (`terrain-floor.ts`, one
 * tilemap layer, seeded per match, rebuilt only when the stage swaps) over the hero's backdrop, then the backdrop of the stage's element, each patch as a rectangle with its own PATTERN (flames, waves, bricks, swirls), a word label above it and a soft glow;
 * earth patches are drawn raised and solid with a shadow so they read as walls; a few ambient particles (embers,
 * droplets, dust, wind streaks) and a spark where a rock stops a shot. A pending stage swap fades the old patches (and
 * crossfades the backdrop) over its 30-tick telegraph, and the new layout fades in. In the Hud scene (so the camera's
 * shake never moves it): a small buff badge ("FIRE x2", "HEAL", "AIR x2") while the player's hero stands in a patch of its
 * own element. Reduced motion drops the particles, the glow pulse and the fades and keeps the patterns, words, badge and
 * spark. Per match: two Arena Images, three Arena Graphics, five Arena Texts, one Hud Graphics and one Hud Text, made on
 * the first frame and reused; the static art is redrawn only when the layout changes (fades are object alpha); particles
 * and sparks come from pooled records, so nothing allocates per frame. One Arena `postupdate` listener; everything goes
 * with the Arena or the Hud (shutdown or destroy).
 */

export { CHIP_DEPTH, LABEL_DEPTH, labelHintAlpha, type TerrainPrefs, type TerrainState };

const states = new WeakMap<Phaser.Scene, () => TerrainState>();

/** The terrain view's last frame in `arena` (test probe), or undefined before it mounts or after teardown. */
export function terrainState(arena: Phaser.Scene): TerrainState | undefined {
  return states.get(arena)?.();
}

/** Paints the live gust swirls of the pool (a ring of MAX_GUSTS slots): two pale-cyan arcs that turn and fade; reduced motion draws a still mark. */
function paintGusts(f: Phaser.GameObjects.Graphics, pool: ReturnType<typeof createSparkPool>, clock: number, reduced: boolean): void {
  for (let g = 0; g < MAX_GUSTS; g++) {
    const age = clock - (pool.at[g] ?? 0);
    if (age < 0 || age >= GUST_TICKS) continue;
    const x = pool.x[g] ?? 0;
    const y = pool.y[g] ?? 0;
    const a = reduced ? 0.9 : 1 - progress(age, 0, GUST_TICKS);
    const r = reduced ? 12 : 6 + age * 0.9;
    const turn = reduced ? 0 : age * 0.35;
    for (let arm = 0; arm < 2; arm++) {
      const from = turn + arm * Math.PI;
      f.lineStyle(4, 0x000000, a * 0.4).beginPath().arc(x, y, r, from, from + 2).strokePath();
      f.lineStyle(2, GUST_COLOR, a).beginPath().arc(x, y, r, from, from + 2).strokePath();
    }
  }
}

type Meets = (l: number, t: number, w: number, h: number) => boolean;

/** The drawn fighters' padded boxes (16 at most), rebuilt each frame; the chips keep clear of them and of the gems. Preallocated. */
function createBodyTracker(arena: Phaser.Scene): { box: Float64Array; lit: Uint8Array; reset: () => void; count: () => number; collect: (c: RenderCharacter) => void; meets: Meets; blocked: Meets } {
  const BODY_PAD = 8;
  const MAX_BODIES = 16;
  const box = new Float64Array(MAX_BODIES * 4);
  const lit = new Uint8Array(MAX_BODIES);
  let bodies = 0;
  const scratch: Box = { x: 0, y: 0, w: 0, h: 0 };
  /** True when the chip rect (left, top, w, h) meets any drawn fighter box. */
  const meets: Meets = (l, t, w, h) => {
    for (let b = 0; b < bodies; b++) {
      const bx = box[b * 4] ?? 0;
      const by = box[b * 4 + 1] ?? 0;
      if (l < bx + (box[b * 4 + 2] ?? 0) && l + w > bx && t < by + (box[b * 4 + 3] ?? 0) && t + h > by) return true;
    }
    return false;
  };
  return {
    box,
    lit,
    reset: (): void => { bodies = 0; },
    count: (): number => bodies,
    collect: (c: RenderCharacter): void => {
      if ((c.flags & (EntityFlag.benched | EntityFlag.dead)) !== 0 || bodies >= MAX_BODIES) return;
      const b = visualBox(c.x, c.y, c.w, c.h, arcadeBodyScale(c.sprite, c.h), scratch, ARENA_W);
      box[bodies * 4] = b.x - BODY_PAD;
      box[bodies * 4 + 1] = b.y - BODY_PAD;
      box[bodies * 4 + 2] = b.w + BODY_PAD * 2;
      box[bodies * 4 + 3] = b.h + BODY_PAD * 2;
      lit[bodies] = c.sprite === 'wispera' ? 1 : 0; // dark mist body: a pale pool, not the umber one (stage-shade.ts)
      bodies++;
    },
    meets,
    /** A fighter box or a drawn gem: the slot a chip does not take. */
    blocked: (l, t, w, h) => meets(l, t, w, h) || onGem(arena, l, t, w, h),
  };
}

/** Marks every chip a (live) fighter stands over or beside, so it fades out of their way. */
function markNear(c: RenderCharacter, chipBox: Float64Array, chipNear: Uint8Array): void {
  if ((c.flags & (EntityFlag.benched | EntityFlag.dead)) !== 0) return;
  for (let i = 0; i < MAX_PATCHES; i++) {
    const x = chipBox[i * 4] ?? 0;
    const y = chipBox[i * 4 + 1] ?? 0;
    if (c.x < x + (chipBox[i * 4 + 2] ?? 0) + 72 && c.x + c.w > x - 72 && c.y < y + (chipBox[i * 4 + 3] ?? 0) + 24 && c.y + c.h > y - 24) chipNear[i] = 1;
  }
}

/** Sets each patch's word and chip (slots, box, art) when the layout changes; returns the index of the one patch whose chip shows. */
function layoutChipLabels(
  p: TerrainParts, stage: number, count: number, rects: readonly number[], highContrast: boolean, a: ChipArrays, labels: string[],
): number {
  labels.length = 0;
  const owner = chipOwner(rects, count, ARENA_W / 2);
  const word = PATCH_WORDS[stage - 1] ?? '';
  for (let i = 0; i < MAX_PATCHES; i++) {
    const t = p.labels[i];
    if (!t) continue;
    if (i >= count) {
      t.setVisible(false);
      continue;
    }
    labels.push(word);
    if (t.text !== word) t.setText(word);
    const cx = (rects[i * 4] ?? 0) + (rects[i * 4 + 2] ?? 0) / 2;
    // Chips sit out toward the nearer horizontal edge of the field (above the patch in the top half, below it in the bottom half), clear of the fighters' row.
    const top = rects[i * 4 + 1] ?? 0;
    const rh = rects[i * 4 + 3] ?? 0;
    const lower = top + rh / 2 > FIELD_MID_Y;
    const above = Math.max(FIELD_TOP_Y, Math.min(FIELD_BOTTOM_Y, top - CHIP_GAP));
    const below = Math.max(FIELD_TOP_Y, Math.min(FIELD_BOTTOM_Y, top + rh + t.height + CHIP_GAP));
    const cy = lower ? below : above;
    a.chipCx[i] = cx;
    a.chipPatchL[i] = rects[i * 4] ?? 0;
    a.chipPatchR[i] = (rects[i * 4] ?? 0) + (rects[i * 4 + 2] ?? 0);
    a.chipYBase[i] = cy;
    a.chipYAlt[i] = lower ? above : below;
    a.chipSlot[i] = 0;
    a.chipClear[i] = 0;
    a.chipX[i] = Number.NaN;
    t.setColor(highContrast ? hex(0xffffff) : LABEL_COLOR).setPosition(cx, cy);
    // The plate grows to hold the element icon at its left; the label's origin shifts it right and up so it still sits at the chip's position.
    const lay = chipLayout(t.width, t.height);
    t.setOrigin(0.5 - lay.textDx / t.width, 1 + lay.textLift / t.height);
    paintChip(p.chips[i], stage, lay.w, lay.h, PATCH_COLORS[stage - 1] ?? 0xffffff, i, highContrast, cx, cy);
    const g = p.chips[i];
    if (g) icon(g, stage, lay.iconDx, -lay.h / 2);
    a.chipBox[i * 4] = cx - lay.w / 2;
    a.chipBox[i * 4 + 1] = cy - lay.h;
    a.chipBox[i * 4 + 2] = lay.w;
    a.chipBox[i * 4 + 3] = lay.h;
  }
  return owner;
}

/** Per frame: collects the drawn fighters' boxes, lays the chips out clear of them and the gems, and marks the chips a fighter stands over. */
function refreshChips(
  view: RenderView, p: TerrainParts, count: number, a: ChipArrays, chipNear: Uint8Array, bodies: ReturnType<typeof createBodyTracker>, viewRect: { x: number; w: number },
): void {
  bodies.reset();
  view.forEachCharacter(bodies.collect);
  placeChipsIn(a, p, count, viewRect, bodies.blocked);
  chipNear.fill(0);
  view.forEachCharacter((c) => { markNear(c, a.chipBox, chipNear); });
  for (let i = 0; i < count; i++) if (bodies.meets(a.chipBox[i * 4] ?? 0, a.chipBox[i * 4 + 1] ?? 0, a.chipBox[i * 4 + 2] ?? 0, a.chipBox[i * 4 + 3] ?? 0)) chipNear[i] = 1;
}

interface ChipFadeIn {
  p: TerrainParts; count: number; stage: number; hint: number; ease: number; bannerUp: boolean; cut: boolean; covered: boolean; owner: number; alpha: number;
  near: Uint8Array; shown: Uint8Array; fade: Float64Array; out: Float64Array;
}

/** Per frame: shows the owner patch's word and chip, easing them toward faint while a fighter stands on or beside the chip. */
function fadeChips(f: ChipFadeIn): void {
  f.p.labels.forEach((t, i) => {
    // Ease toward faint while a fighter stands on or beside the chip, back up when it leaves.
    // Hidden under the ROUND / FIGHT! banners so the chip words never bleed through their letters.
    const on = f.hint > 0 && f.stage !== 3 && i < f.count && i === f.owner && !f.bannerUp && !f.cut && !f.covered; // not under the super cut-in band (qa-r98) or the combo tally
    // A chip that appears (round start, after a banner) with a fighter already on it starts faint instead of fading down in plain view.
    if (on && !f.shown[i] && f.near[i]) f.fade[i] = 0.15;
    f.shown[i] = on ? 1 : 0;
    f.fade[i] = Math.max(0.15, Math.min(1, (f.fade[i] ?? 1) + (f.near[i] ? -f.ease / 64 : f.ease / 100)));
    const a = f.alpha * f.hint * (f.fade[i] ?? 1);
    f.out[i] = on ? a : 0;
    t.setVisible(on).setAlpha(a);
    f.p.chips[i]?.setVisible(on).setAlpha(a);
  });
}

/**
 * Mounts the terrain view (Arena `arena`, HUD `hud`) for `view` and returns the event consumer the Arena feeds every
 * tick. `say` is the Arena's throttled live region; `prefs` the accessibility prefs (read on events and once a second).
 */

export function mountTerrainView(
  arena: Phaser.Scene,
  hud: Phaser.Scene,
  view: RenderView,
  say: (line: Announcement) => void,
  prefs: () => TerrainPrefs,
  /** The match seed (the tile floor's random stream) and Vite's BASE_URL (its atlas URL). */
  seed = 1,
  base = '/',
): (events: readonly SimEvent[]) => void {
  let reduced = prefs().reduceMotion;
  let highContrast = prefs().highContrast;
  const layers = mountLayers(arena, base, seed);
  const noise = mountStageNoise(arena, ARENA_W, ARENA_H + FLOOR_OVERHANG_H); const floorLight = mountFloorLight(arena, ARENA_W, ARENA_H + FLOOR_OVERHANG_H);
  /** True when the Void character is on the field (the Tour's last boss): its arena has no element scenery, only the void backdrop. */
  let voidFight = false;
  let voidChecked = false;
  let parts: TerrainParts | undefined;

  // View time: the view tick plus the frame time since it changed (capped below one tick, so it holds while paused).
  let tick = view.tick;
  let drawnTick = tick;
  let sub = 0;
  const now = (): number => tick + sub / TICK_MS;

  const clocks: EventClocks = { fightBannerUntil: 0, tagCallUntil: 0, crowdTick: -1, crowdSeq: -1 };
  let landedAt = Number.NEGATIVE_INFINITY;
  let healAt = Number.NEGATIVE_INFINITY;
  /** The view time each stage's floor words first showed (stage index, 1 to 4). */
  const firstSeen: (number | undefined)[] = [];
  /** The layout drawn: stage, count and the 20 ints. */
  const drawn = { stage: -1, count: -1, rects: new Array<number>(MAX_PATCHES * 4).fill(-1), alpha: 1, glow: 0, particles: 0, badge: '', backdrop: '', nextBackdrop: 0 };
  const labels: string[] = [];
  const pt: Particle = { x: 0, y: 0, len: 0, r: 0, a: 0 };
  const sparks = createSparkPool(); const gusts = createSparkPool();
  const side = localSideOf(arena); const badgeOf = createBadge(side, localTwoOf(arena));
  // FLOOR-TAGS-1: each chip has a base slot and an alternate on the patch's other side (see createChipArrays).
  const chipArrays = createChipArrays();
  const { chipBox, chipSlot, chipFade } = chipArrays;
  /** How many fighters stand over each chip now (the chip fades out of their way). */
  const chipNear = new Uint8Array(MAX_PATCHES);
  const viewRect = { x: 0, y: 0, w: ARENA_W, h: ARENA_H };
  const bodyTrack = createBodyTracker(arena); const bodyBox = bodyTrack.box;
  /** The one patch whose chip shows (the others' chips stay laid out but hidden; see chipOwner). */
  let chipOwnerIdx = -1;
  const chipAlpha = new Float64Array(MAX_PATCHES);
  const chipShown = new Uint8Array(MAX_PATCHES);

  const made = (): TerrainParts => (parts ??= makeTerrainParts(arena, hud));

  const fx = new TerrainFx({
    swap: () => { made(); },
    changed: (stage, _count, from) => { made(); if (from !== 0 && stage !== from) landedAt = now(); },
    blocked: (x, y) => { addSpark(sparks, x, y, now()); }, diverted: (x, y) => { addSpark(gusts, x, y, now()); },
    // The badge follows the hero's position each frame (the sim's rule); the event only wakes the view.
    stood: () => { made(); },
    healed: () => { healAt = now(); },
    say,
  }, localTwoOf(arena), () => hasVoidFighter(view));
  fx.start(view.arcade()?.stage ?? 0);

  function draw(_time: number, delta: number): void {
    if (drawnTick !== tick) sub = 0;
    else sub = Math.min(TICK_MS - 1, sub + delta);
    drawnTick = tick;
    const ar = view.arcade();
    const p = parts ?? (hud.sys.isActive() && ar ? made() : undefined);
    if (!p || !ar) return;
    const clock = now();
    const stage = ar.stage;
    if (!voidChecked) {
      voidChecked = true;
      voidFight = hasVoidFighter(view);
    }
    /** The element scenery's stage: 0 (none) in the Void's arena. */
    const scenery = voidFight ? 0 : stage;
    const count = Math.min(MAX_PATCHES, ar.patchCount);
    if (sizeTerrainTexts(p, hud)) Object.assign(drawn, { count: -1, badge: ' ' }); // new word sizes: chips and plate repaint
    // The static art, only when the layout changed.
    if (layoutChanged(drawn, stage, count, ar.patches)) {
      drawFloorArt(p, stage, count, ar.patches, highContrast);
      chipOwnerIdx = layoutChipLabels(p, stage, count, ar.patches, highContrast, chipArrays, labels);
    }
    drawBackdrops(arena, p, ar, stage, voidFight, reduced, drawn);
    // Fades are object alpha; the glow pulses on its own.
    drawn.alpha = patchAlpha(ar.swapLeft, clock - landedAt, reduced);
    drawn.glow = glowAlpha(clock, drawn.alpha, reduced);
    p.floor.setAlpha(drawn.alpha);
    layers.update({ scenery, stage, voidFight, alpha: drawn.alpha, ms: clock * TICK_MS, reduced, highContrast, midX: arena.cameras.main.midPoint.x, patches: ar.patches, count });
    noise.update(scenery, drawn.alpha, clock * TICK_MS, reduced);
    p.ambient.update(scenery, (clock * TICK_MS) / 1000, reduced, drawn.alpha);
    p.glow.setAlpha(drawn.glow);
    // The words on the floor are a first-encounter hint (the badge and Help keep naming the buff): shown for a few seconds the first
    // time each stage appears, then the glow ring and the pad art carry it alone.
    // The hint clock starts when the words first show, not under the intro banners (CHIP-FADE-1).
    const bannerUp = ar.phase === RoundPhase.intro || tick < clocks.fightBannerUntil || tick < clocks.tagCallUntil;
    if (stage > 0 && !bannerUp && firstSeen[stage] === undefined) firstSeen[stage] = clock;
    const hint = stage > 0 ? labelHintAlpha(clock - (firstSeen[stage] ?? clock)) : 0;
    const ease = Math.min(Math.max(delta, 0), 50);
    cameraSpan(arena, viewRect);
    refreshChips(view, p, count, chipArrays, chipNear, bodyTrack, viewRect);
    layers.shade.update(scenery, drawn.alpha, highContrast, bodyBox, bodyTrack.count(), bodyTrack.lit); floorLight.update(highContrast ? 0 : scenery, drawn.alpha, bodyBox, bodyTrack.count());
    fadeChips({ p, count, stage, hint, ease, bannerUp, cut: cutUp(hud.registry), covered: chipCovered(arena, hud, chipBox, chipOwnerIdx), owner: chipOwnerIdx, alpha: drawn.alpha, near: chipNear, shown: chipShown, fade: chipFade, out: chipAlpha });
    // Particles (motion only) and sparks.
    const f = p.fx.clear();
    drawn.particles = paintParticles(f, stage, count, clock, ar.patches, drawn.alpha, reduced, highContrast, pt);
    drawSparks(sparks, f, clock, reduced); paintGusts(f, gusts, clock, reduced);
    // The buff badge: the player's hero standing in a patch of its own element.
    const label = badgeOf(view, stage, ar.patches, count);
    if (label !== drawn.badge) {
      drawn.badge = label;
      drawBadgeArt(hud, p, stage, label, highContrast);
    }
    if (label !== '') p.badge.setScale(reduced ? 1 : 1 + 0.15 * (1 - progress(clock, healAt, 12)));
  }

  const off = (): void => {
    arena.events.off('postupdate', draw).off('shutdown', off).off('destroy', off);
    hud.events.off('shutdown', off).off('destroy', off);
    states.delete(arena);
    publishAvoid(hud, undefined);
    layers.destroy();
    noise.destroy(); floorLight.destroy();
    if (parts) destroyParts(parts);
    parts = undefined;
  };
  arena.events.on('postupdate', draw);
  for (const s of [arena, hud]) s.events.once('shutdown', off).once('destroy', off);
  states.set(arena, () => ({
    stage: Math.max(0, drawn.stage), patches: Math.max(0, drawn.count), rects: drawn.rects.slice(0, Math.max(0, drawn.count) * 4),
    labels: [...labels], alpha: drawn.alpha, glow: drawn.glow, particles: drawn.particles, sparks: sparks.count, backdrop: drawn.backdrop,
    nextBackdrop: drawn.nextBackdrop, badge: drawn.badge, chipDepth: CHIP_DEPTH, labelDepth: LABEL_DEPTH,
    ...chipProbe(chipBox, chipAlpha, chipSlot, drawn.count, bodyBox, bodyTrack.count()),
    view: { x: viewRect.x, y: 0, w: viewRect.w, h: ARENA_H }, noise: noise.probe(), floorLight: floorLight.probe(),
  }));
  return (events) => {
    tick = view.tick;
    sub = 0;
    if (tick % 50 === 0) ({ reduceMotion: reduced, highContrast } = prefs());
    fx.consume(eventsFor(events, side)); // the patch line is the local side's
    scanEvents(clocks, events, view.tick, layers.stageArt, now() * TICK_MS);
  };
}
