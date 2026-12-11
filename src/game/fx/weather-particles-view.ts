import type Phaser from 'phaser';
import { WEATHER_TEXTURES, activeLayers, spawnBandX, type CameraWindow, hazeFilterStrength, texturePixels, TEX_SIZE, type Range, type WeatherLayer, type WeatherTex } from './weather-particles';

/**
 * Phaser side of the weather particle art pass (view only; pure rules and tables in `weather-particles.ts`): per element
 * weather a few Phaser 4 ParticleEmitters of grim, muted, textured particles (smoke and fog haze, ash and embers, rain
 * splashes and mist, dust, grit and dry leaves, wind streaks) over a small set of generated grey textures. Haze sits
 * behind the fighters, flecks in front. They ride the weather view's sky-tint fade (`setFade`) and are torn down when the
 * weather changes or ends; with reduced motion nothing is made. Textures are made once per game (canvas textures keep
 * the deterministic noise of `texturePixels`); emitters live in the Arena and go with it.
 */

const BACK_DEPTH = -0.6;
const FRONT_DEPTH = 2.2;
const ARENA_H = 720;
/** The texture-manager key of a weather texture (the one builder; ambient-overlays-view imports it). */
export const weatherTexKey = (id: WeatherTex): string => `weather:${id}`;

/** Makes the generated textures once (they live in the game's texture manager, shared across scenes). */
export function ensureWeatherTextures(scene: Phaser.Scene): void {
  for (const id of WEATHER_TEXTURES) {
    const key = weatherTexKey(id);
    if (scene.textures.exists(key)) continue;
    const [w, h] = TEX_SIZE[id];
    const tex = scene.textures.createCanvas(key, w, h);
    const ctx = tex?.getContext();
    if (!tex || !ctx) continue;
    const data = ctx.createImageData(w, h);
    data.data.set(texturePixels(id));
    ctx.putImageData(data, 0, 0);
    tex.refresh();
  }
}

const mid = (r: Range): number => (r.min + r.max) / 2;

/**
 * The Phaser emitter config for `l` over a playfield `w` px wide. With `viewW` (the camera's visible width, narrower than
 * `w` on the pan camera) the x band spans that view and is relative to the emitter, which `setWindow` moves with the scroll.
 */
export function emitterConfig(l: WeatherLayer, w: number, viewW?: number): Phaser.Types.GameObjects.Particles.ParticleEmitterConfig {
  const band = spawnBandX(l, w, viewW === undefined ? undefined : { scrollX: 0, viewW });
  const cfg: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig = {
    x: { min: band.min, max: band.max },
    y: { min: l.y.min * ARENA_H, max: l.y.max * ARENA_H },
    lifespan: { min: l.lifespan.min, max: l.lifespan.max },
    speedX: { min: l.speedX.min, max: l.speedX.max },
    speedY: { min: l.speedY.min, max: l.speedY.max },
    scale: { start: mid(l.scale.start), end: mid(l.scale.end) },
    alpha: { start: l.alpha.start, end: l.alpha.end },
    tint: [...l.tint],
    quantity: l.quantity,
    frequency: l.frequency,
    emitting: false,
  };
  if (l.gravityY !== undefined) cfg.gravityY = l.gravityY;
  if (l.angle !== undefined) cfg.rotate = l.angle;
  else if (l.rotate) cfg.rotate = { min: -180, max: 180 };
  return cfg;
}

/** Re-aims emitter `e` of layer `l` at the camera window: moved to the scroll, x band resized to the visible width (zoom-safe). */
export function applyWindow(e: Phaser.GameObjects.Particles.ParticleEmitter, l: WeatherLayer, w: number, cam: CameraWindow): void {
  const band = spawnBandX(l, w, { scrollX: 0, viewW: cam.viewW });
  e.setPosition(cam.scrollX, 0);
  e.particleX = { min: band.min, max: band.max };
}

/** Soft blur on a haze emitter via the Phaser 4 filter list; silently skipped when the renderer has no filter support (Canvas). */
export function softenHaze(e: Phaser.GameObjects.Particles.ParticleEmitter, strength: number): void {
  if (strength <= 0) return;
  try {
    const o = e as unknown as { enableFilters?: () => unknown; filters?: { internal?: { addBlur?: (q: number, x: number, y: number, s: number) => unknown } } };
    if (typeof o.enableFilters !== 'function') return;
    o.enableFilters();
    o.filters?.internal?.addBlur?.(0, 2, 2, strength);
  } catch (err) {
    console.debug('haze blur unavailable', err);
    /* no filter support: keep the unfiltered haze */
  }
}

export interface WeatherParticles {
  /** Runs the emitters for weather `kind` (0 none) at once, or stops and clears them; no-op when `kind` is unchanged. */
  set(kind: number, reduced: boolean, playfieldW: number, cam?: CameraWindow): void;
  /** Moves every emitter's spawn band to the camera's scroll (call each frame; cheap, no-op when unchanged). */
  setWindow(cam: CameraWindow): void;
  /** The sky-tint fade, 0..1, applied to every emitter's alpha. */
  setFade(fade: number): void;
  /** Freezes (true) or resumes (false) every emitter, e.g. while the sim is paused; a freeze also holds emitters made later. */
  setFrozen(frozen: boolean): void;
  /** Emitters currently alive (test probe). */
  count(): number;
  destroy(): void;
}

export function createWeatherParticles(scene: Phaser.Scene): WeatherParticles {
  let emitters: Phaser.GameObjects.Particles.ParticleEmitter[] = [];
  let layersOf: readonly WeatherLayer[] = [];
  let width = 0;
  let viewW: number | undefined;
  let current = 0;
  let fade = 1;
  let frozen = false;
  let scrollX = 0;
  const clear = (): void => {
    for (const e of emitters) e.destroy();
    emitters = [];
    layersOf = [];
  };
  return {
    set(kind, reduced, w, cam): void {
      const layers = activeLayers(kind, reduced);
      const want = layers.length === 0 ? 0 : kind;
      if (want === current) return;
      current = want;
      scrollX = cam ? cam.scrollX : 0;
      width = w;
      viewW = cam?.viewW;
      clear();
      if (want === 0) return;
      ensureWeatherTextures(scene);
      for (const l of layers) {
        const e = scene.add.particles(0, 0, weatherTexKey(l.tex), emitterConfig(l, w, cam?.viewW)).setPosition(scrollX, 0).setDepth(l.depth === 'back' ? BACK_DEPTH : FRONT_DEPTH).setAlpha(fade);
        if (l.depth === 'back') softenHaze(e, hazeFilterStrength(kind, reduced));
        e.start(l.advance);
        if (frozen) e.pause();
        emitters.push(e);
      }
      layersOf = layers;
    },
    setWindow(cam): void {
      if (cam.scrollX === scrollX && cam.viewW === viewW) return;
      scrollX = cam.scrollX;
      viewW = cam.viewW;
      emitters.forEach((e, i) => {
        const l = layersOf[i];
        if (l) applyWindow(e, l, width, cam);
      });
    },
    setFade(f): void {
      if (f === fade) return;
      fade = f;
      for (const e of emitters) e.setAlpha(f);
    },
    setFrozen(f): void {
      if (f === frozen) return;
      frozen = f;
      for (const e of emitters) {
        if (f) e.pause();
        else e.resume();
      }
    },
    count: () => emitters.length,
    destroy: clear,
  };
}
