import type Phaser from 'phaser';
import { EntityFlag, type RenderCharacter, type RenderView } from '@core/index';
import { FlashGate } from './flash-gate';
import { looksWest } from '../assets/native-facing';
export const ECHO_TINT = 0xa9c4ee;

/**
 * Echo's idle afterimage (idea idle-echo-afterimage, IA3 remainder): every ~2.5 s a standing Echo throws one faint pale
 * copy of itself a few px behind, fading over 380 ms. View only (no sim state, no `Math.random`): the clock is the view
 * tick, the phase a hash of the entity id. Own pool of two Images, apart from the KO ghosts (pose-layer) and the dash
 * afterimages (defence-view), so it can never take a slot from either; a KO, tag-out or round change drops it at once.
 * A FlashGate caps it to the same rate as the hit flashes (WCAG 2.3.1), nothing under reduced motion, and it is off under
 * high contrast (a flicker of a pale copy adds noise there).
 */
export const ECHO_SPRITE = 'echo';
export const ECHO_PERIOD_TICKS = 125; // 2.5 s
export const ECHO_LIFE_TICKS = 19; // 380 ms
export const ECHO_ALPHA = 0.6;
/** Start offset behind the hero; the copy drifts to (1 + ECHO_DRIFT) times it over its life (3 px was invisible on a 160 px hero). */
export const ECHO_OFFSET_PX = 14;
export const ECHO_DRIFT = 3;
/** Per-tick movement (px) under which the hero counts as standing (same as the idle aura). */
const STAND_STEP = 0.4;
const POOL = 2;
const TINT_FILL = 1; // Phaser.TintModes.FILL (type-only Phaser import keeps this loadable in Node tests)
const GHOST_DEPTH_STEP = 0.1;
const OFF = EntityFlag.benched | EntityFlag.dead;

/** Which 2.5 s period `tick` is in for entity `id`; a change between frames means a throw is due. */
export function echoPeriod(id: number, tick: number): number {
  return Math.floor((tick + ((id * 41) % ECHO_PERIOD_TICKS)) / ECHO_PERIOD_TICKS);
}

/** Alpha of a copy `age` ticks old: linear fade from ECHO_ALPHA to 0 over its life. */
export function echoAlpha(age: number): number {
  return Math.max(0, ECHO_ALPHA * (1 - age / ECHO_LIFE_TICKS));
}

export interface EchoFighters {
  peek(id: number): { readonly image: Phaser.GameObjects.Image } | undefined;
}

export interface EchoProbe {
  readonly live: number;
  readonly thrown: number;
}

const states = new WeakMap<Phaser.Scene, () => EchoProbe>();

/** Test/QA read-out for the scene's Echo afterimages. */
export function echoState(scene: Phaser.Scene): EchoProbe | undefined {
  return states.get(scene)?.();
}

export interface EchoAfterimage {
  /** Per frame (after the character views drew): throws, ages and retires copies. */
  frame(): void;
  destroy(): void;
}

/** Pose the pooled copy `g` like `src`, shifted `dx` px sideways, at full alpha, FILL-tinted. */
function styleCopy(g: Phaser.GameObjects.Image, src: Phaser.GameObjects.Image, dx: number): void {
  g.setTexture(src.texture.key, src.frame.name).setOrigin(src.originX, src.originY).setFlipX(src.flipX).setScale(src.scaleX, src.scaleY)
    .setRotation(src.rotation).setPosition(src.x + dx, src.y).setDepth(src.depth - GHOST_DEPTH_STEP)
    .setTint(ECHO_TINT).setTintMode(TINT_FILL).setAlpha(ECHO_ALPHA).setVisible(true);
}

/** Position/alpha of a live copy of age `age` that trails `src` by `dx` (start offset). */
function driftCopy(g: Phaser.GameObjects.Image | undefined, src: Phaser.GameObjects.Image, dx: number, age: number): void {
  g?.setAlpha(echoAlpha(age)).setX(src.x + dx * (1 + (ECHO_DRIFT * age) / ECHO_LIFE_TICKS));
}

/** Slot already owned by `id`, else a free one, else slot 0 (steal). */
function pickSlot(owner: Int32Array, id: number): number {
  const mine = owner.indexOf(id);
  if (mine >= 0) return mine;
  return Math.max(0, owner.indexOf(-1));
}

function countLive(owner: Int32Array): number {
  let live = 0;
  for (let i = 0; i < owner.length; i++) if ((owner[i] ?? -1) >= 0) live++;
  return live;
}

export function mountEchoAfterimage(
  scene: Phaser.Scene,
  view: RenderView,
  fighters: EchoFighters,
  prefs: () => { readonly reduceMotion: boolean; readonly highContrast: boolean },
): EchoAfterimage {
  const imgs: (Phaser.GameObjects.Image | undefined)[] = new Array<undefined>(POOL).fill(undefined);
  const owner = new Int32Array(POOL).fill(-1);
  const born = new Int32Array(POOL);
  const dirX = new Float64Array(POOL);
  const period = new Map<number, number>();
  const gate = new FlashGate();
  let tick = 0;
  let lastTick = -1;
  let thrown = 0;
  let reduced = false;
  let contrast = false;
  const seen = new Set<number>();
  const offIds = new Set<number>();

  const retire = (i: number): void => {
    owner[i] = -1;
    imgs[i]?.setVisible(false);
  };

  const throwCopy = (c: RenderCharacter, src: Phaser.GameObjects.Image): void => {
    const i = pickSlot(owner, c.id);
    const g = (imgs[i] ??= scene.add.image(0, 0, '__DEFAULT').setVisible(false));
    owner[i] = c.id;
    born[i] = tick;
    dirX[i] = looksWest(c.sprite, src.flipX) ? ECHO_OFFSET_PX : -ECHO_OFFSET_PX;
    styleCopy(g, src, dirX[i] ?? 0);
    thrown++;
  };

  const visit = (c: RenderCharacter): void => {
    if (c.sprite !== ECHO_SPRITE) return;
    if ((c.flags & OFF) !== 0) {
      offIds.add(c.id);
      period.delete(c.id);
      return;
    }
    seen.add(c.id);
    const prev = period.get(c.id);
    const p = echoPeriod(c.id, tick);
    period.set(c.id, p);
    if (prev === undefined || prev === p || reduced || contrast) return;
    const src = fighters.peek(c.id)?.image;
    if (!src?.visible) return;
    if (Math.abs(c.x - c.px) + Math.abs(c.y - c.py) >= STAND_STEP) return;
    if (!gate.allow(c.id, tick)) return;
    throwCopy(c, src);
  };

  const frame = (): void => {
    reduced = prefs().reduceMotion;
    contrast = prefs().highContrast;
    tick = view.tick;
    if (tick < lastTick) {
      period.clear();
      gate.clear();
      for (let i = 0; i < POOL; i++) retire(i);
    }
    lastTick = tick;
    seen.clear();
    offIds.clear();
    view.forEachCharacter(visit);
    for (const id of period.keys()) if (!seen.has(id)) period.delete(id);
    for (let i = 0; i < POOL; i++) {
      const id = owner[i] ?? -1;
      if (id < 0) continue;
      const age = tick - (born[i] ?? 0);
      const src = fighters.peek(id)?.image;
      if (!src?.visible || !seen.has(id) || offIds.has(id) || age >= ECHO_LIFE_TICKS || reduced || contrast) {
        retire(i);
        continue;
      }
      driftCopy(imgs[i], src, dirX[i] ?? 0, age);
    }
  };

  states.set(scene, () => ({ live: countLive(owner), thrown }));
  return {
    frame,
    destroy(): void {
      states.delete(scene);
      for (const g of imgs) g?.destroy();
      imgs.fill(undefined);
    },
  };
}
