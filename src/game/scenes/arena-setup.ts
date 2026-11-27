import type Phaser from 'phaser';
import { arcadePlayfield, type RenderView } from '@core/index';
import { createArenaAudio, type ArenaAudio } from '../audio/arena-audio';
import type { AudioContextLike } from '../audio/audio-manager';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../boot/viewport';
import { counted } from '../platform/test-hook';
import { Backdrop } from '../views/backdrop';
import { createStageAmbient, type StageAmbient } from '../fx/stage-ambient-view';
import { mountTallFills } from './tall-fills';

/** The stage layers behind the fighters (view only); each is undefined when the match has none. */
export interface ArenaStage {
  backdrop: Backdrop | undefined;
  arcadeBg: Phaser.GameObjects.Image | undefined;
  ambient: StageAmbient | undefined;
}

/** Mounts the Classic backdrop or the Arcade background image, the tall fills and the stage ambient particles. */
export function mountStage(scene: Phaser.Scene, view: RenderView, arcade: boolean, cleanups: (() => void)[]): ArenaStage {
  const width = LOGICAL_WIDTH;
  const height = LOGICAL_HEIGHT;
  const stage: ArenaStage = { backdrop: undefined, arcadeBg: undefined, ambient: undefined };
  const element = view.heroElement();
  const bg = element && scene.textures.exists(`bg:${element}`) ? element : undefined;
  if (!arcade && element) stage.backdrop = new Backdrop(scene, element, bg && `bg:${bg}`);
  else if (bg) stage.arcadeBg = scene.add.image(0, 0, `bg:${bg}`).setOrigin(0, 0).setDisplaySize(arcade ? arcadePlayfield().w : width, height).setDepth(-1).setVisible(!arcade); // QA r126: hidden until the sim stage is known (syncArcadeBg)
  if (element && arcade) mountTallFills(scene, view, element, bg ? `bg:${bg}` : undefined, cleanups);
  if (element) stage.ambient = createStageAmbient(scene, element, arcade ? arcadePlayfield().w : width);
  return stage;
}

/** Sounds Phaser already decoded, played through the AudioManager (Ctrl-M mute, unlock on the first gesture). */
export function createSceneAudio(scene: Phaser.Scene): ArenaAudio | undefined {
  const mgr = scene.sound as unknown as { context?: AudioContextLike };
  return createArenaAudio({
    ctx: mgr.context,
    buffer: (id): unknown => scene.cache.audio.get(`snd:${id}`) as unknown,
    gestures: counted(window),
    storage: window.localStorage,
  });
}
