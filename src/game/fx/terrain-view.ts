import type Phaser from 'phaser';
import { cameraSpan, publishAvoid } from './terrain-view-util';
import { RoundPhase, type RenderView, type SimEvent } from '@core/index';
import type { Announcement } from '../a11y/announcer';
import { mountStageBackdrop, type StageBackdrop } from './terrain-stage';
import { createChipSet, destroyParts, chipProbe, fadeChips, layoutLabels, makeTerrainParts, refreshChips } from './terrain-view-chipset';
import { drawBadgeArt, drawFloorArt, type TerrainParts } from './terrain-view-draw';
import { addSpark, createHeroFinder, createSparkPool, drawBackdrops, drawSparks, hasVoidFighter, heroBadge, layoutChanged, scanEvents, type EventClocks } from './terrain-view-frame';
import { paintParticles } from './terrain-particle-paint';
import {
  ARENA_H, ARENA_W, CHIP_DEPTH, LABEL_DEPTH, TILES_DEPTH, labelHintAlpha, type TerrainPrefs, type TerrainState,
} from './terrain-view-consts';
import { mountTileFloor, type TileFloor } from './terrain-floor';
import { mountVoidFloor, type VoidFloor } from './void-floor';
import { mountEarthLight, type EarthLight } from './earth-light';
import { mountStageShade, type StageShade } from './stage-shade';
import {
  MAX_PATCHES, TICK_MS,
  TerrainFx, glowAlpha, patchAlpha, progress, type Particle,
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
  const sparks = createSparkPool();
  const hero = createHeroFinder();
  const chips = createChipSet();
  const made = (): TerrainParts => (parts ??= makeTerrainParts(arena, hud));

  const fx = new TerrainFx({
    swap: () => { made(); },
    changed: (stage, _count, from) => { made(); if (from !== 0 && stage !== from) landedAt = now(); },
    blocked: (x, y) => { addSpark(sparks, x, y, now()); },
    // The badge follows the hero's position each frame (the sim's rule); the event only wakes the view.
    stood: () => { made(); },
    healed: () => { healAt = now(); },
    say,
  });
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
    // The static art, only when the layout changed.
    if (layoutChanged(drawn, stage, count, ar.patches)) {
      drawFloorArt(p, stage, count, ar.patches, highContrast);
      layoutLabels(chips, p, stage, count, ar.patches, highContrast, labels);
    }
    drawBackdrops(arena, p, ar, stage, voidFight, reduced, drawn);
    // Fades are object alpha; the glow pulses on its own.
    drawn.alpha = patchAlpha(ar.swapLeft, clock - landedAt, reduced);
    drawn.glow = glowAlpha(clock, drawn.alpha, reduced);
    p.floor.setAlpha(drawn.alpha);
    tiles.update(scenery, drawn.alpha);
    voidFloor.update(voidFight && stage > 0, drawn.alpha, clock * TICK_MS, reduced);
    earthLight.update(scenery, drawn.alpha, clock * TICK_MS, reduced, highContrast);
    stageArt.update(scenery, arena.cameras.main.midPoint.x, clock * TICK_MS, reduced);
    p.ambient.update(scenery, (clock * TICK_MS) / 1000, reduced, drawn.alpha);
    p.glow.setAlpha(drawn.glow);
    // The words on the floor are a first-encounter hint (the badge and Help keep naming the buff): shown for a few seconds the first
    // time each stage appears, then the glow ring and the pad art carry it alone.
    // The hint clock starts when the words first show, not under the intro banners (CHIP-FADE-1).
    const bannerUp = ar.phase === RoundPhase.intro || tick < clocks.fightBannerUntil || tick < clocks.tagCallUntil;
    if (stage > 0 && !bannerUp && firstSeen[stage] === undefined) firstSeen[stage] = clock;
    const hint = stage > 0 ? labelHintAlpha(clock - (firstSeen[stage] ?? clock)) : 0;
    cameraSpan(arena, chips.viewRect);
    refreshChips(chips, view, p, count);
    shade.update(scenery, drawn.alpha, highContrast, chips.bodyBox, chips.bodies);
    fadeChips(chips, p, count, hint, bannerUp, hud.registry.get('tte.cut') === true, stage, drawn.alpha, Math.min(Math.max(delta, 0), 50));
    // Particles (motion only) and sparks.
    const f = p.fx.clear();
    drawn.particles = paintParticles(f, stage, count, clock, ar.patches, drawn.alpha, reduced, highContrast, pt);
    drawSparks(sparks, f, clock, reduced);
    // The buff badge: the player's hero standing in a patch of its own element.
    const label = heroBadge(hero, view, stage, ar.patches, count);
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
    for (const o of [tiles, voidFloor, stageArt, earthLight, shade]) o.destroy();
    if (parts) destroyParts(parts);
    parts = undefined;
  };
  arena.events.on('postupdate', draw);
  for (const s of [arena, hud]) s.events.once('shutdown', off).once('destroy', off);
  states.set(arena, () => ({
    stage: Math.max(0, drawn.stage), patches: Math.max(0, drawn.count), rects: drawn.rects.slice(0, Math.max(0, drawn.count) * 4),
    labels: [...labels], alpha: drawn.alpha, glow: drawn.glow, particles: drawn.particles, sparks: sparks.count, backdrop: drawn.backdrop,
    nextBackdrop: drawn.nextBackdrop, badge: drawn.badge, chipDepth: CHIP_DEPTH, labelDepth: LABEL_DEPTH,
    ...chipProbe(chips, drawn.count),
    view: { x: chips.viewRect.x, y: 0, w: chips.viewRect.w, h: ARENA_H },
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
    scanEvents(clocks, events, view.tick, stageArt, now() * TICK_MS);
  };
}
