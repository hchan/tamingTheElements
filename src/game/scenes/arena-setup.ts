import type Phaser from 'phaser';
import { arcadePlayfield, type RenderView } from '@core/index';
import { createArenaAudio, type ArenaAudio } from '../audio/arena-audio';
import type { AudioContextLike } from '../audio/audio-manager';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../boot/viewport';
import { safeLocalStorage } from '../platform/storage/local-save-store';
import { counted } from '../platform/test-hook';
import { Backdrop } from '../views/backdrop';
import { createStageAmbient, type StageAmbient } from '../fx/stage-ambient-view';
import { createStageMusic, type StageMusic } from '../audio/stage-music-hook';
import { sceneryElementOf } from './arena-logic';

/** The stage layers behind the fighters (view only); each is undefined when the match has none. */
export interface ArenaStage {
  backdrop: Backdrop | undefined;
  arcadeBg: Phaser.GameObjects.Image | undefined;
  ambient: StageAmbient | undefined;
}

/** Mounts the Classic backdrop or the Arcade background image, and the ambient particles (of the stage on screen, `sceneryElementOf`). */
export function mountStage(scene: Phaser.Scene, view: RenderView, arcade: boolean): ArenaStage {
  const width = LOGICAL_WIDTH;
  const height = LOGICAL_HEIGHT;
  const stage: ArenaStage = { backdrop: undefined, arcadeBg: undefined, ambient: undefined };
  const element = view.heroElement();
  const bg = element && scene.textures.exists(`bg:${element}`) ? element : undefined;
  if (!arcade && element) stage.backdrop = new Backdrop(scene, element, bg && `bg:${bg}`);
  else if (bg) stage.arcadeBg = scene.add.image(0, 0, `bg:${bg}`).setOrigin(0, 0).setDisplaySize(arcade ? arcadePlayfield().w : width, height).setDepth(-1).setVisible(!arcade); // QA r126: hidden until the sim stage is known (syncArcadeBg)
  if (element) stage.ambient = createStageAmbient(scene, sceneryElementOf(view), arcade ? arcadePlayfield().w : width);
  return stage;
}

/** Sounds Phaser already decoded, played through the AudioManager (Ctrl-M mute, unlock on the first gesture). */
export function createSceneAudio(scene: Phaser.Scene): ArenaAudio | undefined {
  const mgr = scene.sound as unknown as HeldManager;
  const arena = createArenaAudio({
    ctx: mgr.context,
    buffer: (id): unknown => scene.cache.audio.get(`snd:${id}`) as unknown,
    gestures: counted(window),
    storage: safeLocalStorage(),
  });
  return arena && mgr.context ? holdWhenShownUnfocused(holdUntilFocus(arena, mgr.context, mgr), mgr.context) : arena;
}

type HeldContext = AudioContextLike & { suspend?(): Promise<void> };
/** Phaser's sound manager: unless `gameLostFocus`, it resumes a suspended context on every game step. */
type HeldManager = { context?: HeldContext; gameLostFocus?: boolean };

/**
 * Phaser holds the sound on blur, but a fight that opens in a window already out of focus (an online match found, a
 * rematch) gets no blur: hold it here until the focus comes, and tell Phaser so its game steps leave it held.
 */
function holdUntilFocus(arena: ArenaAudio, ctx: HeldContext, mgr: HeldManager): ArenaAudio {
  if (typeof document === 'undefined' || document.hasFocus()) return arena;
  const target = counted(window);
  let listening = true;
  const off = (): void => {
    if (listening) target.removeEventListener('focus', release);
    listening = false;
  };
  const release = (): void => {
    off();
    mgr.gameLostFocus = false;
    void ctx.resume().catch(() => undefined); // refused without a gesture: the next one unlocks
  };
  target.addEventListener('focus', release);
  mgr.gameLostFocus = true;
  void ctx.suspend?.().catch(() => undefined);
  return { audio: arena.audio, dispose: () => { off(); arena.dispose(); } };
}

/** Phaser's own wait before it resumes the sound of a tab shown again. */
const SHOWN_RESUME_MS = 100;

/**
 * Phaser resumes the sound of a tab shown again, focused or not (the window uncovered while another app has the keys): hold
 * it again. Its listener is older than this one, so of the two equal waits its resume runs first.
 */
function holdWhenShownUnfocused(arena: ArenaAudio, ctx: HeldContext): ArenaAudio {
  if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return arena;
  const doc = counted(document);
  let wait: ReturnType<typeof setTimeout> | undefined;
  const shown = (): void => {
    if (document.hidden) return;
    clearTimeout(wait);
    wait = setTimeout(() => {
      if (!document.hasFocus()) void ctx.suspend?.().catch(() => undefined);
    }, SHOWN_RESUME_MS);
  };
  doc.addEventListener('visibilitychange', shown);
  return { audio: arena.audio, dispose: () => { doc.removeEventListener('visibilitychange', shown); clearTimeout(wait); arena.dispose(); } };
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

/** Starts the stage score on the audio manager's music bus (mute and volume apply); disposed with the scene. */
export function mountStageMusic(audio: ArenaAudio | undefined, view: RenderView, cleanups: (() => void)[]): StageMusic | undefined {
  const music = createStageMusic(audio?.audio as never, view.arcade() ? sceneryElementOf(view) : view.heroElement());
  if (music) cleanups.push(() => { music.dispose(); });
  return music;
}
