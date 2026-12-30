import type Phaser from 'phaser';
import type { Element } from '@core/index';
import type { FxSink } from './fx-sink';
import { sparkStyleFor } from './hit-feel';
import { FlashGate } from './flash-gate';
import { createImpactLayer } from './impact-view';
import { createStreakLayer } from './hit-streak-view';
import { createDebrisLayer } from './hit-debris-view';
import { createFrostLayer } from './frost-view';
import { createSignatureLayer } from './signature-view';
import { createShockLayer } from './shock-view';
import { SPARK_POOL, createSparkPool } from './spark-pool';
import { cancelKoPunch, koPunch } from './arena-pan';
import { cancelSuperCutFx, superCutFx } from './super-cut';
import { createHyperBanner } from './hyper-banner-view';
import { arcadeBodyScale } from '../views/display-scale';

/** The Phaser-backed `FxSink` of `EventFx` (split out of event-fx.ts to keep it under its size cap; re-exported there). */

const BURST_DISTANCE = 24;
/** Horizontal direction (-1 or 1) from the attacker to the victim (right when the attacker is unknown or level). */
function awayFrom(attacker: FxPoint | undefined, victim: FxPoint): number {
  return attacker && attacker.x > victim.x ? -1 : 1;
}
const SPARK_MS = 100;
export { SPARK_POOL };

/** What the Phaser sink needs from the arena's character views (the image and element feed the super cut-in). */
export interface FxTarget {
  readonly image: Phaser.GameObjects.Image;
  readonly element: Element;
  flash(tint: number, holdFrames?: number): void;
  jitter(untilTick: number): void;
  /** Squash-and-recoil from a hit that arrived at view tick `tick`, pushed towards `dirX` (-1 or 1). */
  recoil?(dirX: number, strength: number, tick: number): void;
  /** Forward lunge from a blow that landed at view tick `tick`, towards `dirX` (-1 or 1). */
  lunge?(dirX: number, strength: number, tick: number): void;
}

/** A character's box centre and height in logical px. */
export interface FxPoint {
  readonly x: number;
  readonly y: number;
  readonly h: number;
}

/**
 * Phaser-backed sink. `viewOf` resolves an entity id to its character view and `at` to its current sim position (not
 * the last drawn one, which lags a placement or a step made between two renders); `numberAt` receives floating damage
 * numbers (the Arcade HUD model) in logical coordinates; `paused` holds particles while the sim is paused; `viewTick` is the
 * view tick (the super cinematic runs on it). The super cinematic code is loaded on the first super (Arcade only).
 */
export function createPhaserFxSink(
  scene: Phaser.Scene,
  viewOf: (id: number) => FxTarget | undefined,
  at: (id: number) => FxPoint | undefined,
  paused: () => boolean,
  viewTick: () => number,
  numberAt?: (x: number, y: number, amount: number, scaled: boolean, counter: boolean, target: number) => void,
  highContrast: () => boolean = () => false,
  heroOf: (id: number) => string | undefined = () => undefined,
  reducedMotion: () => boolean = () => false,
): FxSink {
  const centre = at;
  // Top of the drawn head: Arcade sprites are the sim box grown about the feet, so the sim top is mid-body (WP-HC1).
  const headTop = (id: number, p: { y: number; h: number }): number => p.y - p.h / 2 - (numberAt ? p.h * (arcadeBodyScale(heroOf(id) ?? '', p.h) - 1) : 0);
  const gate = new FlashGate();
  const impacts = createImpactLayer(scene, paused);
  const streakLayer = createStreakLayer(scene, paused, highContrast);
  const debrisLayer = createDebrisLayer(scene, paused);
  const shock = createShockLayer(scene, paused);
  const frost = createFrostLayer(scene, paused);
  const signature = createSignatureLayer(scene, paused);
  const spawn = createSparkPool(scene, paused);
  const hyperBanner = createHyperBanner(scene, paused);
  return {
    flash(target, tint, holdFrames = 0): void {
      if (gate.allow(target, viewTick())) viewOf(target)?.flash(tint, holdFrames);
    },
    burst(target, offsets, count, color, element): void {
      const p = centre(target);
      if (!p) return;
      const st = sparkStyleFor(element);
      for (let i = 0; i < count; i++) {
        spawn(p.x, p.y, (offsets[2 * i] ?? 0) * BURST_DISTANCE * st.reach, (offsets[2 * i + 1] ?? 0) * BURST_DISTANCE * st.reach + st.drift, color, st.radius, st.lifeMs);
      }
    },
    koPunch(target): void {
      const p = target === undefined ? null : centre(target);
      koPunch(scene, p ? { x: p.x, y: p.y } : undefined);
    },
    koWash(): void {
      shock.wash();
    },
    ring(target, color, weight): void {
      const p = centre(target);
      if (p) shock.ring(p.x, p.y, color, weight);
    },
    frost(target): void {
      const p = centre(target);
      if (p) frost.burst(p.x, p.y, p.y + p.h / 2 - 6);
    },
    signature(target, element): void {
      const p = centre(target);
      if (p) signature.burst(p.x, p.y, p.y + p.h / 2 - 6, element);
    },
    superHit(target, amount, fraction, flash, reduced): void {
      const p = centre(target);
      if (p) shock.superHit(p.x, p.y - p.h / 2 - 34, amount, fraction, flash, reduced, target);
    },
    spark(target, color, element, attacker): void {
      const p = centre(target);
      if (!p) return;
      spawn(p.x, p.y, 0, 0, color, 8, SPARK_MS);
      if (element) streakLayer.still(p.x, p.y, awayFrom(attacker === undefined ? undefined : centre(attacker), p), color, element);
    },
    impact(target, element): void {
      const p = centre(target);
      if (p) impacts.spawn(p.x, p.y, element);
    },
    shake(durationMs, intensity): void {
      scene.cameras.main.shake(durationMs, intensity);
    },
    jitter(target, untilTick): void {
      viewOf(target)?.jitter(untilTick);
    },
    streaks(attacker, target, color, strength, element): void {
      const p = centre(target);
      if (p) streakLayer.spawn(p.x, p.y, awayFrom(centre(attacker), p), color, strength, element);
    },
    debris(attacker, target, element, strength): void {
      const p = centre(target);
      if (p) debrisLayer.spawn(p.x, p.y, awayFrom(centre(attacker), p), element, strength);
    },
    recoil(attacker, target, strength): void {
      const p = centre(target);
      if (p) viewOf(target)?.recoil?.(awayFrom(centre(attacker), p), strength, viewTick());
    },
    lunge(attacker, target, strength): void {
      const p = centre(target);
      const a = centre(attacker);
      if (p && a) viewOf(attacker)?.lunge?.(awayFrom(a, p), strength, viewTick());
    },
    pop(target, amount, size): void {
      const p = centre(target);
      if (p && size > 0) shock.pop(p.x, headTop(target, p) - 34, amount, size, target);
    },
    number(target, amount, scaled, counter): void {
      const p = centre(target);
      if (p && numberAt) numberAt(p.x, headTop(target, p), amount, scaled, counter, target);
    },
    banner(text): void {
      hyperBanner.show(text, reducedMotion());
    },
    superCut(caster, fromTick, untilTick, reduced, superId): void {
      const v = viewOf(caster);
      superCutFx(scene, v, heroOf(caster), centre(caster)?.x, fromTick, untilTick, reduced, viewTick, paused, superId);
    },
    cancelSuper(): void {
      cancelSuperCutFx(scene);
    },
    cancelKo(): void {
      cancelKoPunch(scene);
      shock.cancelWash();
    },
    cancelBanner(): void {
      hyperBanner.hide();
    },
  };
}
