import type Phaser from 'phaser';
import { arcadePlayfield, type Element, type RenderView } from '@core/index';
import { createArenaAudio, type ArenaAudio } from '../audio/arena-audio';
import type { AudioContextLike } from '../audio/audio-manager';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../boot/viewport';
import { safeLocalStorage } from '../platform/storage/local-save-store';
import { counted } from '../platform/test-hook';
import { Backdrop } from '../views/backdrop';
import { createStageAmbient, type StageAmbient } from '../fx/stage-ambient-view';
import { createStageMusic, type StageMusic } from '../audio/stage-music-hook';
import { arenaElement } from './arena-logic';

/** The stage layers behind the fighters (view only); each is undefined when the match has none. */
export interface ArenaStage {
  backdrop: Backdrop | undefined;
  arcadeBg: Phaser.GameObjects.Image | undefined;
  ambient: StageAmbient | undefined;
}

/** Mounts the Classic backdrop or the Arcade background image, the stage ambient particles. */
export function mountStage(scene: Phaser.Scene, view: RenderView, arcade: boolean): ArenaStage {
  const width = LOGICAL_WIDTH;
  const height = LOGICAL_HEIGHT;
  const stage: ArenaStage = { backdrop: undefined, arcadeBg: undefined, ambient: undefined };
  const element = view.heroElement();
  const bg = element && scene.textures.exists(`bg:${element}`) ? element : undefined;
  if (!arcade && element) stage.backdrop = new Backdrop(scene, element, bg && `bg:${bg}`);
  else if (bg) stage.arcadeBg = scene.add.image(0, 0, `bg:${bg}`).setOrigin(0, 0).setDisplaySize(arcade ? arcadePlayfield().w : width, height).setDepth(-1).setVisible(!arcade); // QA r126: hidden until the sim stage is known (syncArcadeBg)
  if (element) stage.ambient = arenaAmbient(scene, view, arcade ? arcadePlayfield().w : width);
  return stage;
}

/** The particles of the arena the fight is in: made once the sim has drawn it, and again when a cast swaps it (as the floor does). */
function arenaAmbient(scene: Phaser.Scene, view: RenderView, width: number): StageAmbient {
  let inner: StageAmbient | undefined;
  let shown: string | undefined;
  return {
    update(reduced): void {
      const element = arenaElement(view);
      if (element && element !== shown) {
        inner?.destroy();
        shown = element;
        inner = createStageAmbient(scene, element as Element, width);
      }
      inner?.update(reduced);
    },
    state: () => inner?.state() ?? { emitters: 0, particles: 0 },
    destroy: () => { inner?.destroy(); },
  };
}

/** Sounds Phaser already decoded, played through the AudioManager (Ctrl-M mute, unlock on the first gesture). */
export function createSceneAudio(scene: Phaser.Scene): ArenaAudio | undefined {
  const mgr = scene.sound as unknown as { context?: AudioContextLike };
  return createArenaAudio({
    ctx: mgr.context,
    buffer: (id): unknown => scene.cache.audio.get(`snd:${id}`) as unknown,
    gestures: counted(window),
    storage: safeLocalStorage(),
  });
}

/**
 * Caps the sprite batch at 3 textures. With 4 or more in one batch (floor, hero sheet, ambient glow and grain...) the
 * multi-texture shader sampled the wrong unit for part of a sprite under SwiftShader (Treenoc drawn as pale water-coloured
 * triangles, QA r71); the arena has few textures, so the extra flushes are cheap. No-op on the Canvas renderer.
 */
export const ARENA_MAX_TEXTURE_UNITS = 3;
export function limitTextureBatch(scene: Phaser.Scene): void {
  const nodes = (scene.game.renderer as { renderNodes?: { setMaxParallelTextureUnits?: (n: number) => void } }).renderNodes;
  nodes?.setMaxParallelTextureUnits?.(ARENA_MAX_TEXTURE_UNITS);
}

/** The world rectangle the main camera shows (the Arcade pan camera zooms and scrolls it). */
export function cameraArenaView(scene: Phaser.Scene): { x: number; y: number; w: number; h: number } {
  const c = scene.cameras.main;
  const w = c.width / c.zoom;
  const h = c.height / c.zoom;
  return { x: c.scrollX + c.width / 2 - w / 2, y: c.scrollY + c.height / 2 - h / 2, w, h };
}

/**
 * Starts the score of the arena the fight is in on the audio manager's music bus (mute and volume apply); disposed with the
 * scene. The arena is known only from tick 1, so the score is chosen then and kept for the whole fight.
 */
export function mountStageMusic(audio: ArenaAudio | undefined, view: RenderView, cleanups: (() => void)[]): StageMusic | undefined {
  const host = audio?.audio;
  if (!host || !view.heroElement()) return undefined;
  let score: StageMusic | undefined;
  let chosen = false;
  let disposed = false;
  const music: StageMusic = {
    tick(): void {
      const element = chosen || disposed ? null : arenaElement(view);
      if (element !== null) {
        chosen = true;
        score = createStageMusic(host as never, element);
      }
      score?.tick();
    },
    dispose(): void {
      disposed = true;
      score?.dispose();
    },
  };
  cleanups.push(() => { music.dispose(); });
  return music;
}
