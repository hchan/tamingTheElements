import type Phaser from 'phaser';
import { FIGHT_BANNER_TICKS } from '../hud/round-announcer';
import { cameraSpan, publishAvoid } from './terrain-view-util';
import { EntityFlag, RoundPhase, SimEventKind, type RenderCharacter, type RenderView, type SimEvent } from '@core/index';
import type { Announcement } from '../a11y/announcer';
import { coreDisplayWidth } from '../boot/viewport';
import { mountStageBackdrop, type StageBackdrop } from './terrain-stage';
import { LABEL_COLOR, hex, icon } from './terrain-chip-icons';
import { placeChipsIn, type ChipArrays } from './terrain-view-chips';
import { backdropImage, drawBadgeArt, drawFloorArt, makeText, paintChip, type TerrainParts } from './terrain-view-draw';
import { paintParticles, paintSparks } from './terrain-particle-paint';
import {
  AMBIENT_DEPTH, ARENA_H, ARENA_W, BADGE_PX, BG_DEPTH, CHIP_DEPTH, CHIP_GAP, FIELD_BOTTOM_Y, FIELD_MID_Y, FIELD_TOP_Y, FLOOR_DEPTH, FX_DEPTH,
  GLOW_DEPTH, HUD_DEPTH, LABEL_DEPTH, LABEL_PX, TAG_CALL_TICKS, TILES_DEPTH, labelHintAlpha, type TerrainPrefs, type TerrainState,
} from './terrain-view-consts';
import { mountAmbient } from './terrain-ambient';
import { mountTileFloor, type TileFloor } from './terrain-floor';
import { mountVoidFloor, type VoidFloor } from './void-floor';
import { mountEarthLight, type EarthLight } from './earth-light';
import { mountStageShade, type StageShade } from './stage-shade';
import { arcadeHeroScale, visualBox, type Box } from '../views/hero-scale';
import {
  MAX_PATCHES, MAX_SPARKS, PATCH_COLORS, PATCH_WORDS, STAGE_ELEMENTS, TICK_MS,
  TerrainFx, badgeText, chipLayout, chipOwner, glowAlpha, nextBackdropAlpha, patchAlpha, progress, type Particle,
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

/** The drawn fighters' padded boxes (16 at most), rebuilt each frame; the chips keep clear of them. Preallocated. */
function createBodyTracker(): { box: Float64Array; reset: () => void; count: () => number; collect: (c: RenderCharacter) => void; meets: (l: number, t: number, w: number, h: number) => boolean } {
  const BODY_PAD = 8;
  const MAX_BODIES = 16;
  const box = new Float64Array(MAX_BODIES * 4);
  let bodies = 0;
  const scratch: Box = { x: 0, y: 0, w: 0, h: 0 };
  return {
    box,
    reset: (): void => { bodies = 0; },
    count: (): number => bodies,
    collect: (c: RenderCharacter): void => {
      if ((c.flags & (EntityFlag.benched | EntityFlag.dead)) !== 0 || bodies >= MAX_BODIES) return;
      const b = visualBox(c.x, c.y, c.w, c.h, arcadeHeroScale(c.h), scratch, ARENA_W);
      box[bodies * 4] = b.x - BODY_PAD;
      box[bodies * 4 + 1] = b.y - BODY_PAD;
      box[bodies * 4 + 2] = b.w + BODY_PAD * 2;
      box[bodies * 4 + 3] = b.h + BODY_PAD * 2;
      bodies++;
    },
    /** True when the chip rect (left, top, w, h) meets any drawn fighter box. */
    meets: (l: number, t: number, w: number, h: number): boolean => {
      for (let b = 0; b < bodies; b++) {
        const bx = box[b * 4] ?? 0;
        const by = box[b * 4 + 1] ?? 0;
        if (l < bx + (box[b * 4 + 2] ?? 0) && l + w > bx && t < by + (box[b * 4 + 3] ?? 0) && t + h > by) return true;
      }
      return false;
    },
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

interface ChipFadeIn {
  p: TerrainParts; count: number; stage: number; hint: number; ease: number; bannerUp: boolean; cut: boolean; owner: number; alpha: number;
  near: Uint8Array; shown: Uint8Array; fade: Float64Array; out: Float64Array;
}

/** Per frame: shows the owner patch's word and chip, easing them toward faint while a fighter stands on or beside the chip. */
function fadeChips(f: ChipFadeIn): void {
  f.p.labels.forEach((t, i) => {
    // Ease toward faint while a fighter stands on or beside the chip, back up when it leaves.
    // Hidden under the ROUND / FIGHT! banners so the chip words never bleed through their letters.
    const on = f.hint > 0 && f.stage !== 3 && i < f.count && i === f.owner && !f.bannerUp && !f.cut; // not under the super cut-in band (qa-r98)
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
  const tiles: TileFloor = mountTileFloor(arena, base, seed, TILES_DEPTH);
  const voidFloor: VoidFloor = mountVoidFloor(arena, ARENA_W, ARENA_H, TILES_DEPTH);
  const stageArt: StageBackdrop = mountStageBackdrop(arena, base);
  const earthLight: EarthLight = mountEarthLight(arena);
  const shade: StageShade = mountStageShade(arena, ARENA_W, ARENA_H, TILES_DEPTH + 0.05);
  /** True when the Void character is on the field (the Tour's last boss): its arena has no element scenery, only the void backdrop. */
  let voidFight = false;
  let voidChecked = false;
  let parts: TerrainParts | undefined;

  // View time: the view tick plus the frame time since it changed (capped below one tick, so it holds while paused).
  let tick = view.tick;
  /** The FIGHT! banner's last tick (the floor words stay hidden until then). */
  let fightBannerUntil = 0;
  /** The tag call's last tick (the floor chips hide under "TAG!" / "<NAME> IN!" so the words never overlap). */
  let tagCallUntil = 0;
  let drawnTick = tick;
  let sub = 0;
  const now = (): number => tick + sub / TICK_MS;

  let crowdTick = -1;
  let crowdSeq = -1;
  let landedAt = Number.NEGATIVE_INFINITY;
  let healAt = Number.NEGATIVE_INFINITY;
  /** The view time each stage's floor words first showed (stage index, 1 to 4). */
  const firstSeen: (number | undefined)[] = [];
  /** The layout drawn: stage, count and the 20 ints. */
  const drawn = { stage: -1, count: -1, rects: new Array<number>(MAX_PATCHES * 4).fill(-1), alpha: 1, glow: 0, particles: 0, badge: '', backdrop: '', nextBackdrop: 0 };
  const labels: string[] = [];
  const pt: Particle = { x: 0, y: 0, len: 0, r: 0, a: 0 };
  // Pooled sparks: a ring of MAX_SPARKS slots, the oldest overwritten.
  const sparkX = new Float64Array(MAX_SPARKS);
  const sparkY = new Float64Array(MAX_SPARKS);
  const sparkAt = new Float64Array(MAX_SPARKS).fill(Number.NEGATIVE_INFINITY);
  let sparkNext = 0;
  let sparks = 0;
  const hero = { stage: 0, x: 0, y: 0, found: false };
  /** Each floor chip's box (x, y, w, h) and how many fighters stand over it now (the chip fades out of their way). */
  const chipBox = new Float64Array(MAX_PATCHES * 4);
  const chipNear = new Uint8Array(MAX_PATCHES);
  // FLOOR-TAGS-1: each chip has a base slot (today's rule) and an alternate on the patch's other side; per frame it is kept inside the
  // camera's view and out from under the drawn (2x) fighters. Preallocated, nothing per frame.
  const chipCx = new Float64Array(MAX_PATCHES);
  const chipPatchL = new Float64Array(MAX_PATCHES);
  const chipPatchR = new Float64Array(MAX_PATCHES);
  const chipYBase = new Float64Array(MAX_PATCHES);
  const chipYAlt = new Float64Array(MAX_PATCHES);
  const chipX = new Float64Array(MAX_PATCHES).fill(Number.NaN);
  const chipY = new Float64Array(MAX_PATCHES).fill(Number.NaN);
  const chipSlot = new Uint8Array(MAX_PATCHES);
  const chipClear = new Uint8Array(MAX_PATCHES);
  const viewRect = { x: 0, y: 0, w: ARENA_W, h: ARENA_H };
  const bodyTrack = createBodyTracker();
  const bodyBox = bodyTrack.box;
  const chipFade = new Float64Array(MAX_PATCHES).fill(1);
  const chipArrays: ChipArrays = { chipBox, chipCx, chipPatchL, chipPatchR, chipYBase, chipYAlt, chipX, chipY, chipSlot, chipClear, chipFade };
  const meetsBody = bodyTrack.meets;
  const placeChips = (p: TerrainParts, count: number): void => { placeChipsIn(chipArrays, p, count, viewRect, meetsBody); };
  /** The one patch whose chip shows (the others' chips stay laid out but hidden; see chipOwner). */
  let chipOwnerIdx = -1;
  const chipAlpha = new Float64Array(MAX_PATCHES);
  const chipShown = new Uint8Array(MAX_PATCHES);

  const visit = (c: RenderCharacter): void => {
    if (hero.found || c.team !== 0 || (c.flags & (EntityFlag.benched | EntityFlag.dead)) !== 0) return;
    hero.found = true;
    hero.stage = STAGE_ELEMENTS.indexOf(c.element as (typeof STAGE_ELEMENTS)[number]) + 1;
    hero.x = c.x + c.w / 2;
    hero.y = c.y + c.h / 2;
  };

  /** The objects, made on the first frame the Hud runs. */
  const made = (): TerrainParts => {
    // Up to 1.3x on a phone (the weather badge's boost), so the words stay near 8 CSS px.
    const boost = Math.min(1.3, Math.max(1, 900 / (coreDisplayWidth(hud) || 900)));
    parts ??= {
      bg: undefined,
      next: undefined,
      glow: arena.add.graphics().setDepth(GLOW_DEPTH),
      floor: arena.add.graphics().setDepth(FLOOR_DEPTH),
      fx: arena.add.graphics().setDepth(FX_DEPTH),
      labels: Array.from({ length: MAX_PATCHES }, () => makeText(arena, Math.round(LABEL_PX * boost), 5).setOrigin(0.5, 1).setPadding(8, 2, 8, 3).setDepth(LABEL_DEPTH)),
      chips: Array.from({ length: MAX_PATCHES }, () => arena.add.graphics().setDepth(CHIP_DEPTH).setVisible(false)),
      plate: hud.add.graphics().setDepth(HUD_DEPTH),
      badge: makeText(hud, Math.round(BADGE_PX * boost), 5).setOrigin(0, 0).setDepth(HUD_DEPTH),
      ambient: mountAmbient(arena, hud, AMBIENT_DEPTH),
    };
    return parts;
  };

  const fx = new TerrainFx({
    swap(): void {
      made();
    },
    changed(stage, _count, from): void {
      made();
      if (from !== 0 && stage !== from) landedAt = now();
    },
    blocked(x, y): void {
      sparkX[sparkNext] = x + 20;
      sparkY[sparkNext] = y + 20;
      sparkAt[sparkNext] = now();
      sparkNext = (sparkNext + 1) % MAX_SPARKS;
    },
    stood(): void {
      // The badge follows the hero's position each frame (the sim's rule); the event only wakes the view.
      made();
    },
    healed(): void {
      healAt = now();
    },
    say,
  });
  fx.start(view.arcade()?.stage ?? 0);

  const backdrop = (cur: Phaser.GameObjects.Image | undefined, stage: number, depth: number): Phaser.GameObjects.Image | undefined => backdropImage(arena, voidFight, cur, stage, depth);

  const drawFloor = (p: TerrainParts, stage: number, count: number, rects: readonly number[]): void => { drawFloorArt(p, stage, count, rects, highContrast); };

  const drawLabels = (p: TerrainParts, stage: number, count: number, rects: readonly number[]): void => {
    chipOwnerIdx = layoutChipLabels(p, stage, count, rects, highContrast, chipArrays, labels);
  };

  const drawBadge = (p: TerrainParts, stage: number, label: string): void => { drawBadgeArt(hud, p, stage, label, highContrast); };

  const found = (): boolean => hero.found;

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
      view.forEachCharacter((c) => { if (c.element === 'void') voidFight = true; });
    }
    /** The element scenery's stage: 0 (none) in the Void's arena. */
    const scenery = voidFight ? 0 : stage;
    const count = Math.min(MAX_PATCHES, ar.patchCount);
    // The static art, only when the layout changed.
    let changed = stage !== drawn.stage || count !== drawn.count;
    for (let i = 0; i < count * 4 && !changed; i++) changed = ar.patches[i] !== drawn.rects[i];
    if (changed) {
      drawn.stage = stage;
      drawn.count = count;
      for (let i = 0; i < MAX_PATCHES * 4; i++) drawn.rects[i] = ar.patches[i] ?? 0;
      drawFloor(p, stage, count, ar.patches);
      drawLabels(p, stage, count, ar.patches);
    }
    // Backdrop of the stage, the next one fading in over a swap's telegraph.
    p.bg = stage > 0 ? backdrop(p.bg, stage, BG_DEPTH) : p.bg;
    drawn.backdrop = p.bg && stage > 0 ? (voidFight ? 'void' : (STAGE_ELEMENTS[stage - 1] ?? '')) : '';
    drawn.nextBackdrop = voidFight ? 0 : nextBackdropAlpha(ar.swapLeft, reduced);
    if (drawn.nextBackdrop > 0) p.next = backdrop(p.next, ar.swapTo, BG_DEPTH + 0.01)?.setAlpha(drawn.nextBackdrop).setVisible(true);
    else p.next?.setVisible(false);
    // Fades are object alpha; the glow pulses on its own.
    drawn.alpha = patchAlpha(ar.swapLeft, clock - landedAt, reduced);
    drawn.glow = glowAlpha(clock, drawn.alpha, reduced);
    p.floor.setAlpha(drawn.alpha);
    tiles.update(scenery, drawn.alpha, ar.patches, count);
    voidFloor.update(voidFight && stage > 0, drawn.alpha, clock * TICK_MS, reduced);
    earthLight.update(scenery, drawn.alpha, clock * TICK_MS, reduced, highContrast);
    stageArt.update(scenery, arena.cameras.main.midPoint.x, clock * TICK_MS, reduced);
    p.ambient.update(scenery, (clock * TICK_MS) / 1000, reduced, drawn.alpha);
    p.glow.setAlpha(drawn.glow);
    // The words on the floor are a first-encounter hint (the badge and Help keep naming the buff): shown for a few seconds the first
    // time each stage appears, then the glow ring and the pad art carry it alone.
    // The hint clock starts when the words first show, not under the intro banners (CHIP-FADE-1).
    const bannerUp = ar.phase === RoundPhase.intro || tick < fightBannerUntil || tick < tagCallUntil;
    if (stage > 0 && !bannerUp && firstSeen[stage] === undefined) firstSeen[stage] = clock;
    const hint = stage > 0 ? labelHintAlpha(clock - (firstSeen[stage] ?? clock)) : 0;
    const ease = Math.min(Math.max(delta, 0), 50);
    cameraSpan(arena, viewRect);
    bodyTrack.reset();
    view.forEachCharacter(bodyTrack.collect);
    shade.update(scenery, drawn.alpha, highContrast, bodyBox, bodyTrack.count());
    placeChips(p, count);
    chipNear.fill(0);
    view.forEachCharacter((c) => { markNear(c, chipBox, chipNear); });
    for (let i = 0; i < count; i++) if (meetsBody(chipBox[i * 4] ?? 0, chipBox[i * 4 + 1] ?? 0, chipBox[i * 4 + 2] ?? 0, chipBox[i * 4 + 3] ?? 0)) chipNear[i] = 1;
    fadeChips({ p, count, stage, hint, ease, bannerUp, cut: hud.registry.get('tte.cut') === true, owner: chipOwnerIdx, alpha: drawn.alpha, near: chipNear, shown: chipShown, fade: chipFade, out: chipAlpha });
    // Particles (motion only) and sparks.
    const f = p.fx.clear();
    drawn.particles = paintParticles(f, stage, count, clock, ar.patches, drawn.alpha, reduced, highContrast, pt);
    sparks = paintSparks(f, sparkX, sparkY, sparkAt, clock, reduced);
    // The buff badge: the player's hero standing in a patch of its own element.
    hero.found = false;
    view.forEachCharacter(visit);
    const label = found() ? badgeText(stage, hero.stage, ar.patches, count, hero.x, hero.y) : '';
    if (label !== drawn.badge) {
      drawn.badge = label;
      drawBadge(p, stage, label);
    }
    if (label !== '') p.badge.setScale(reduced ? 1 : 1 + 0.15 * (1 - progress(clock, healAt, 12)));
  }

  const off = (): void => {
    arena.events.off('postupdate', draw).off('shutdown', off).off('destroy', off);
    hud.events.off('shutdown', off).off('destroy', off);
    states.delete(arena);
    publishAvoid(hud, undefined);
    tiles.destroy();
    voidFloor.destroy();
    stageArt.destroy();
    earthLight.destroy();
    shade.destroy();
    if (parts) {
      parts.ambient.destroy();
      for (const o of [parts.bg, parts.next, parts.glow, parts.floor, parts.fx, parts.plate, parts.badge, ...parts.labels, ...parts.chips]) o?.destroy();
    }
    parts = undefined;
  };
  arena.events.on('postupdate', draw);
  for (const s of [arena, hud]) s.events.once('shutdown', off).once('destroy', off);
  states.set(arena, () => ({
    stage: Math.max(0, drawn.stage), patches: Math.max(0, drawn.count), rects: drawn.rects.slice(0, Math.max(0, drawn.count) * 4),
    labels: [...labels], alpha: drawn.alpha, glow: drawn.glow, particles: drawn.particles, sparks, backdrop: drawn.backdrop,
    nextBackdrop: drawn.nextBackdrop, badge: drawn.badge, chipDepth: CHIP_DEPTH, labelDepth: LABEL_DEPTH,
    chips: Array.from({ length: Math.max(0, drawn.count) }, (_, i) => ({ x: chipBox[i * 4] ?? 0, y: chipBox[i * 4 + 1] ?? 0, w: chipBox[i * 4 + 2] ?? 0, h: chipBox[i * 4 + 3] ?? 0, alpha: chipAlpha[i] ?? 0, slot: chipSlot[i] ?? 0 })),
    view: { x: viewRect.x, y: 0, w: viewRect.w, h: ARENA_H },
    bodies: Array.from({ length: bodyTrack.count() }, (_, b) => ({ x: bodyBox[b * 4] ?? 0, y: bodyBox[b * 4 + 1] ?? 0, w: bodyBox[b * 4 + 2] ?? 0, h: bodyBox[b * 4 + 3] ?? 0 })),
  }));
  return (events) => {
    tick = view.tick;
    sub = 0;
    if (tick % 50 === 0) {
      const pr = prefs();
      reduced = pr.reduceMotion;
      highContrast = pr.highContrast;
    }
    fx.consume(events);
    for (const e of events) if (e.kind === SimEventKind.fight) fightBannerUntil = view.tick + FIGHT_BANNER_TICKS;
    for (const e of events) if (e.kind === SimEventKind.tagIn) tagCallUntil = view.tick + TAG_CALL_TICKS;
    for (const e of events) {
      if (e.tick < crowdTick || (e.tick === crowdTick && e.seq <= crowdSeq)) continue;
      const kind = e.kind === SimEventKind.hitConfirmed ? 'hit' : e.kind === SimEventKind.superStarted ? 'super' : e.kind === SimEventKind.ko ? 'ko' : undefined;
      if (kind === undefined) continue;
      crowdTick = e.tick;
      crowdSeq = e.seq;
      stageArt.rouse(kind, now() * TICK_MS);
    }
  };
}
