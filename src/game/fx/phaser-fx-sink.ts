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
import { koPunch } from './arena-pan';
import { superCutFx } from './super-cut';
import { arcadeHeroScale } from '../views/hero-scale';

/** The Phaser-backed `FxSink` of `EventFx` (split out of event-fx.ts to keep it under its size cap; re-exported there). */

const BURST_DISTANCE = 24;
/** Horizontal direction (-1 or 1) from the attacker to the victim (right when the attacker is unknown or level). */
function awayFrom(attacker: FxPoint | undefined, victim: FxPoint): number {
  return attacker && attacker.x > victim.x ? -1 : 1;
}
/** Particles start a quarter of the way out, so a burst reads as a ring even on its first (or a paused) frame. */
const BURST_START = 0.25;
const SPARK_MS = 100;
/** Pool size of spark dots: at most this many in flight; extra particles are dropped. */
export const SPARK_POOL = 64;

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

type Spawn = (x: number, y: number, dx: number, dy: number, color: number, radius: number, life: number) => void;

/** The pooled spark dots (see inside); returns the `spawn` function. */
function createSparkPool(scene: Phaser.Scene, paused: () => boolean): Spawn {
  // Pooled dots (at most SPARK_POOL): dots[0..live) are in flight, advanced by one scene update listener that only
  // exists while dots are in flight. Finished dots are swapped behind `live`, so nothing allocates after warm-up.
  interface Dot {
    circle: Phaser.GameObjects.Arc;
    x0: number;
    y0: number;
    dx: number;
    dy: number;
    age: number;
    life: number;
  }
  const dots: Dot[] = [];
  let live = 0;
  let attached = false;
  const detach = (): void => {
    if (!attached) return;
    attached = false;
    scene.events.off('update', tick);
    scene.events.off('shutdown', drop);
    scene.events.off('destroy', drop);
  };
  /** Scene is going away: Phaser destroys the circles with it, so just forget them. */
  const drop = (): void => {
    dots.length = 0;
    live = 0;
    detach();
  };
  function tick(_time: number, delta: number): void {
    if (paused()) return;
    for (let i = live - 1; i >= 0; i--) {
      const d = dots[i];
      if (!d) continue;
      d.age += delta;
      const t = d.age / d.life;
      if (t >= 1) {
        d.circle.setVisible(false);
        live--;
        dots[i] = dots[live] ?? d;
        dots[live] = d;
        continue;
      }
      const k = BURST_START + (1 - BURST_START) * t;
      d.circle.setPosition(d.x0 + d.dx * k, d.y0 + d.dy * k).setAlpha(1 - t);
    }
    if (live === 0) detach();
  }
  const attach = (): void => {
    if (attached) return;
    attached = true;
    scene.events.on('update', tick);
    scene.events.once('shutdown', drop);
    scene.events.once('destroy', drop);
  };
  return (x: number, y: number, dx: number, dy: number, color: number, radius: number, life: number): void => {
    if (live >= SPARK_POOL) return;
    let d = dots[live];
    if (!d) {
      d = { circle: scene.add.circle(0, 0, radius, color).setDepth(10), x0: 0, y0: 0, dx: 0, dy: 0, age: 0, life };
      dots.push(d);
    }
    d.circle.setRadius(radius).setFillStyle(color).setPosition(x + dx * BURST_START, y + dy * BURST_START).setAlpha(1).setVisible(true);
    d.x0 = x;
    d.y0 = y;
    d.dx = dx;
    d.dy = dy;
    d.age = 0;
    d.life = life;
    live++;
    attach();
  };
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
  numberAt?: (x: number, y: number, amount: number, scaled: boolean, counter: boolean) => void,
  highContrast: () => boolean = () => false,
  heroOf: (id: number) => string | undefined = () => undefined,
): FxSink {
  const centre = at;
  // Top of the drawn head: Arcade sprites are the sim box grown about the feet, so the sim top is mid-body (WP-HC1).
  const headTop = (p: { y: number; h: number }): number => p.y - p.h / 2 - (numberAt ? p.h * (arcadeHeroScale(p.h) - 1) : 0);
  const gate = new FlashGate();
  const impacts = createImpactLayer(scene, paused);
  const streakLayer = createStreakLayer(scene, paused, highContrast);
  const debrisLayer = createDebrisLayer(scene, paused);
  const shock = createShockLayer(scene, paused);
  const frost = createFrostLayer(scene, paused);
  const signature = createSignatureLayer(scene, paused);
  const spawn = createSparkPool(scene, paused);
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
      if (p) shock.superHit(p.x, p.y - p.h / 2 - 34, amount, fraction, flash, reduced);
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
      if (p && size > 0) shock.pop(p.x, headTop(p) - 34, amount, size);
    },
    number(target, amount, scaled, counter): void {
      const p = centre(target);
      if (p && numberAt) numberAt(p.x, headTop(p), amount, scaled, counter);
    },
    superCut(caster, fromTick, untilTick, reduced, superId): void {
      const v = viewOf(caster);
      superCutFx(scene, v, heroOf(caster), centre(caster)?.x, fromTick, untilTick, reduced, viewTick, paused, superId);
    },
  };
}
