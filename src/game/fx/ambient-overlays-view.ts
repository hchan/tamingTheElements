import type Phaser from 'phaser';
import { arcadePlayfield, type RenderView } from '@core/index';
import { LOGICAL_HEIGHT } from '../boot/viewport';
import type { AmbientState } from './ambient-weather';
import { Lightning, overlayLayers } from './ambient-overlays';
import { emittersFrozen, WEATHER_TEXTURES, texturePixels, TEX_SIZE, type WeatherLayer, type WeatherTex } from './weather-particles';
import { applyWindow, emitterConfig, softenHaze } from './weather-particles-view';

/**
 * Phaser side of the ambient sky overlays (weather-d2-overlays-view; pure rules in `ambient-overlays.ts`). The Arena mounts
 * it in every Arcade match (a lazy chunk); it idles until something calls `set` (the D1 crossfade view will, from the
 * ambient schedule; tests do through the `ambientOverlay` probe). Each state runs its layers as Phaser 4 emitters (haze
 * behind the fighters, flecks in front), lightning is a short grey-white wash through the FlashGate, and reduced motion
 * makes neither. Emitters pause with the sim; everything goes with the scene. The textures are the weather art pass's.
 */

const BACK_DEPTH = -0.6;
const FRONT_DEPTH = 2.2;
const FLASH_DEPTH = 2.3;
const TICK_MS = 20;
const texKey = (id: WeatherTex): string => `weather:${id}`;

export interface AmbientOverlayState {
  state: AmbientState;
  emitters: number;
  particles: number;
  flashes: number;
  refused: number;
  flash: number;
}

const handles = new WeakMap<Phaser.Scene, { set(state: AmbientState): void; state(): AmbientOverlayState }>();

/** Forces the overlay state (test and D1 hook); false before the view mounts. */
export function setAmbientOverlay(scene: Phaser.Scene, state: AmbientState): boolean {
  const h = handles.get(scene);
  h?.set(state);
  return h !== undefined;
}

/** The overlay's last frame (test probe), or undefined before the view mounts. */
export function ambientOverlayState(scene: Phaser.Scene): AmbientOverlayState | undefined {
  return handles.get(scene)?.state();
}

/** The weather art pass's textures (made once per game; shared with weather-particles-view). */
function ensureTextures(scene: Phaser.Scene): void {
  for (const id of WEATHER_TEXTURES) {
    if (scene.textures.exists(texKey(id))) continue;
    const [w, h] = TEX_SIZE[id];
    const tex = scene.textures.createCanvas(texKey(id), w, h);
    const ctx = tex?.getContext();
    if (!tex || !ctx) continue;
    const data = ctx.createImageData(w, h);
    data.data.set(texturePixels(id));
    ctx.putImageData(data, 0, 0);
    tex.refresh();
  }
}

export function mountAmbientOverlays(scene: Phaser.Scene, view: RenderView, seed: number, reduceMotion: () => boolean): void {
  const w = arcadePlayfield().w;
  const lightning = new Lightning();
  let state: AmbientState = 'clear';
  let reduced = false;
  let emitters: Phaser.GameObjects.Particles.ParticleEmitter[] = [];
  let layersOf: readonly WeatherLayer[] = [];
  let win = { scrollX: 0, viewW: w };
  let wash: Phaser.GameObjects.Rectangle | undefined;
  let flash = 0;
  let lastTick = view.tick;
  let stalledMs = 0;
  let frozen = false;

  const clear = (): void => {
    for (const e of emitters) e.destroy();
    emitters = [];
    layersOf = [];
  };
  const camWindow = (): { scrollX: number; viewW: number } => {
    const v = scene.cameras.main.worldView;
    return { scrollX: v.x, viewW: v.width };
  };
  const rebuild = (): void => {
    clear();
    const layers: readonly WeatherLayer[] = overlayLayers(state, reduced);
    if (layers.length === 0) return;
    ensureTextures(scene);
    win = camWindow();
    layersOf = layers;
    for (const l of layers) {
      const e = scene.add.particles(0, 0, texKey(l.tex), emitterConfig(l, w, win.viewW)).setPosition(win.scrollX, 0).setDepth(l.depth === 'back' ? BACK_DEPTH : FRONT_DEPTH);
      if (l.depth === 'back') softenHaze(e, 1);
      e.start(l.advance);
      if (frozen) e.pause();
      emitters.push(e);
    }
  };

  const frame = (): void => {
    const now = reduceMotion();
    if (now !== reduced) {
      reduced = now;
      rebuild();
    }
    const cam = camWindow();
    if (cam.scrollX !== win.scrollX || cam.viewW !== win.viewW) {
      win = cam;
      emitters.forEach((e, i) => {
        const l = layersOf[i];
        if (l) applyWindow(e, l, w, cam);
      });
    }
    const tick = view.tick;
    stalledMs = tick === lastTick ? Math.min(stalledMs + scene.game.loop.delta, 1000) : 0;
    lastTick = tick;
    const hold = emittersFrozen(stalledMs, TICK_MS);
    if (hold !== frozen) {
      frozen = hold;
      for (const e of emitters) {
        if (hold) e.pause();
        else e.resume();
      }
    }
    flash = lightning.alpha(seed, state, tick, reduced);
    if (flash > 0) {
      wash ??= scene.add.rectangle(0, 0, w, LOGICAL_HEIGHT, 0xdfe6ea).setOrigin(0, 0).setDepth(FLASH_DEPTH);
      wash.setAlpha(flash).setVisible(true);
    } else wash?.setVisible(false);
  };

  const off = (): void => {
    scene.events.off('postupdate', frame).off('shutdown', off).off('destroy', off);
    handles.delete(scene);
    clear();
    wash?.destroy();
    wash = undefined;
  };

  reduced = reduceMotion();
  handles.set(scene, {
    set(next): void {
      if (next === state) return;
      state = next;
      rebuild();
    },
    state: () => ({ state, emitters: emitters.length, particles: emitters.reduce((n, e) => n + e.getAliveParticleCount(), 0), flashes: lightning.shown, refused: lightning.refused, flash }),
  });
  scene.events.on('postupdate', frame).once('shutdown', off).once('destroy', off);
}
