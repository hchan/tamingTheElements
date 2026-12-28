import type Phaser from 'phaser';
import type { RenderView, SimEvent } from '@core/index';
import { MISSING_PART_TEXT } from '../boot/error-screen';
import { getPrefs } from '../platform/a11y/prefs';
import { notify } from '../platform/storage/notices';
import { retryLoad } from '../platform/retry-load';
import type { ArcadeHudModel } from '../hud/arcade-hud';
import type { CharacterView } from '../views/character-view';
import type { EntityViewPool } from '../views/entity-view-pool';
import type { ProjectileView } from '../views/projectile-view';
import type { MotionSmoother } from '../fx/ability-motion-view';
import type { Announcement } from '../a11y/announcer';
import { HUD_SCENE } from './Hud';

type EventFeed = (events: readonly SimEvent[]) => void;

/** What the lazy view chunks need from the Arena, and where they hand their per-tick feeds back. */
export interface LazyViewDeps {
  scene: Phaser.Scene;
  view: RenderView;
  /** `view` with a called assist partner on screen (views/assist-stage.ts); the pose layer draws from it. */
  stageView: RenderView;
  /** Arcade HUD model of this match (undefined in Classic). */
  hud: ArcadeHudModel | undefined;
  pool: EntityViewPool<CharacterView>;
  projPool: EntityViewPool<ProjectileView>;
  seed: number;
  /** True while this match's view is still the Arena's current one (a restart drops late chunks). */
  viewCurrent: () => boolean;
  /** True while this match's Arcade HUD model is still the Arena's current one. */
  hudCurrent: () => boolean;
  say: (line: Announcement) => void;
  frameAlpha: () => number;
  framePos: () => number;
  simPositionOf: (id: number) => { x: number; y: number } | undefined;
  setRounds: (f: EventFeed) => void;
  setTerrain: (f: EventFeed) => void;
  setPoses: (f: EventFeed) => void;
  setCcFeed: (f: EventFeed) => void;
  setCleanseFx: (f: EventFeed) => void;
  setGemFx: (f: EventFeed) => void;
  setTrapFx: (f: EventFeed) => void;
  /** The live gem block (SimState.gems), undefined once the match is gone. */
  gems: () => Int32Array | undefined;
  setMotion: (m: MotionSmoother) => void;
}

/**
 * Runs `use` once an optional view chunk loads; a dropped request gets one quiet second try (`retryLoad`). A failed load never
 * stops the fight, but the player is told to reload: after an update the old files are gone, and the fight would otherwise run
 * with traps, terrain and poses silently missing.
 */
function optional<T>(chunk: () => Promise<T>, use: (m: T) => void): void {
  void retryLoad(chunk).then(use, () => { notify(MISSING_PART_TEXT); });
}

/** Starts every lazy view chunk (each its own Vite chunk) and wires its feed back to the Arena; view only. */
export function mountLazyViews(d: LazyViewDeps): void {
  const { scene, view, hud, pool, projPool } = d;
  const reduced = (): boolean => getPrefs().reduceMotion;
  const say = d.say;
  if (hud) {
    const hudScene = scene.scene.get(HUD_SCENE);
    optional(() => import('../hud/round-view'), (m) => {
      if (d.hudCurrent()) d.setRounds(m.mountRoundView(scene, hudScene, view, say, getPrefs, pool));
    });
    // The terrain view (its own lazy chunk), fed beside the round view.
    optional(() => import('../fx/terrain-view'), (m) => {
      if (d.hudCurrent()) d.setTerrain(m.mountTerrainView(scene, hudScene, view, say, getPrefs, d.seed, import.meta.env.BASE_URL));
    });
    // The Eternal Void's horizon band and turning rings (stage 9 presentation; mounts only when a void fighter is in the match).
    optional(() => import('../views/void-stage'), (m) => {
      if (d.hudCurrent()) m.mountVoidStage(scene, view, d.frameAlpha, reduced, d.framePos);
    });
    // The ambient sky weather (weather-d1-crossfade-view, its own lazy chunk).
    optional(() => import('../fx/ambient-weather-view'), (m) => {
      if (d.hudCurrent()) m.mountAmbientWeatherView(scene, view, d.seed, reduced, () => view.ambientWeather());
    });
    // The trap markers (WP 39b, its own lazy chunk).
    optional(() => import('../fx/trap-view'), (m) => {
      if (d.hudCurrent()) d.setTrapFx(m.mountTrapView(scene, view, reduced, hudScene));
    });
    // Element gems and their pickup bursts (element-gems-g4-mount-slice, its own lazy chunk).
    optional(() => import('../fx/gem-view'), (m) => {
      if (d.hudCurrent()) d.setGemFx(m.mountGemView(scene, view, d.gems, reduced));
    });
    // The day-phase chip (luminance-arena-chip-wiring, its own lazy chunk); draws nothing when the sim flag is off.
    optional(() => import('../hud/luminance-chip-view'), (m) => {
      if (d.hudCurrent()) m.mountLuminanceChip(scene, hudScene, view, d.seed);
    });
    // The stage hazard telegraph (stage-selection-hazards, its own lazy chunk).
    optional(() => import('../fx/hazard-view'), (m) => {
      if (d.hudCurrent()) m.mountHazardView(scene, view, reduced, say);
    });
    // The ambient sky overlays (weather-d2-overlays-view, its own lazy chunk); idle until the D1 view or a test sets a state.
    optional(() => import('../fx/ambient-overlays-view'), (m) => {
      if (d.hudCurrent()) m.mountAmbientOverlays(scene, view, d.seed, reduced);
    });
    // Own-element patch effects (own-element-tile-effects WP 1, its own lazy chunk).
    optional(() => import('../fx/own-element-view'), (m) => {
      if (d.hudCurrent()) m.mountOwnElementView(scene, view, reduced);
    });
  }
  // Melee danger-zone outlines (ability-telegraphs, its own lazy chunk).
  optional(() => import('../fx/danger-view'), (m) => {
    if (d.viewCurrent()) m.mountDangerView(scene, view, reduced);
  });
  // Buff auras and the Fire Heal pop (ability-graphics-audit-defects, its own lazy chunk).
  optional(() => import('../fx/ability-aura-view'), (m) => {
    if (d.viewCurrent()) m.mountAbilityAuraView(scene, view, reduced);
  });
  // Throw/pull smoothing: foe body shift, tendril, shock rings, slide dust (ability-smoothness, its own lazy chunk).
  optional(() => import('../fx/ability-motion-view'), (m) => {
    if (!d.viewCurrent()) return;
    const smoother = new m.MotionSmoother({ positionOf: d.simPositionOf, reduced });
    d.setMotion(smoother);
    m.mountAbilityMotionView(scene, view, smoother, reduced, d.framePos);
  });
  // Idle element auras around every active hero (idle-element-auras, its own lazy chunk).
  optional(() => import('../fx/idle-aura-view'), (m) => {
    if (d.viewCurrent()) m.mountIdleAuraView(scene, view, d.frameAlpha, reduced, () => getPrefs().highContrast, d.framePos);
  });
  // Status apply bursts, expiry fades and the debuff loops (buff-debuff-animation, its own lazy chunk).
  optional(() => import('../fx/status-fx-view'), (m) => {
    if (d.viewCurrent()) m.mountStatusFxView(scene, view, reduced);
  });
  optional(() => import('../fx/cc-view'), (m) => {
    if (d.viewCurrent()) d.setCcFeed(m.mountCcView(scene, view, d.frameAlpha, reduced, () => getPrefs().highContrast, d.framePos));
  });
  // Cleanse animation on the casting hero (elemental-cleanse presentation, its own lazy chunk).
  optional(() => import('../fx/cleanse-view'), (m) => {
    if (d.viewCurrent()) d.setCleanseFx(m.mountCleanseView(scene, view, getPrefs));
  });
  // The pose layer (lazy chunk): smooth walking, leans, Arcade poses, projectile easing (docs/ARCHITECTURE.md).
  optional(() => import('../views/pose-layer'), (m) => {
    if (d.viewCurrent()) d.setPoses(m.mountPoseLayer(scene, d.stageView, pool, projPool, getPrefs));
  });
}
