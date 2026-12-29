import { MUSIC_ELEMENTS, type MusicElement } from './stage-music-score';
import { StageMusicPlayer, type MusicHost } from './stage-music-player';

/** The slice of StageMusicPlayer the hook drives, so tests can inject a fake. */
export interface MusicPlayerLike {
  start(): void;
  tick(): void;
  dispose(): void;
}

export type MusicPlayerFactory = (host: MusicHost, element: MusicElement) => MusicPlayerLike;

export interface StageMusic {
  /** Call once per frame from the scene update; starts the score on the first frame after audio unlock. */
  tick(): void;
  /** Cuts the score (match end, scene shutdown). Safe to call twice; later ticks do nothing. */
  dispose(): void;
}

/** The stage element as a score element, or undefined when the stage has no score. */
export function musicElementOf(stage: string | undefined): MusicElement | undefined {
  return MUSIC_ELEMENTS.find((e) => e === stage);
}

/**
 * Lifecycle for one battle's stage music; undefined when there is no audio or no scored stage. `stage` may be a getter: the
 * score changes with the stage it names (and none starts while it names none).
 */
export function createStageMusic(
  host: MusicHost | undefined,
  stage: string | undefined | (() => string | undefined),
  make: MusicPlayerFactory = (h, e) => new StageMusicPlayer(h, e),
): StageMusic | undefined {
  const wanted = typeof stage === 'function' ? stage : (): string | undefined => stage;
  if (!host || (typeof stage !== 'function' && !musicElementOf(stage))) return undefined;
  let player: MusicPlayerLike | undefined;
  let playing: MusicElement | undefined;
  let disposed = false;
  return {
    tick(): void {
      if (disposed) return;
      const element = musicElementOf(wanted());
      if (element && element !== playing && host.isUnlocked) {
        player?.dispose();
        player = make(host, element);
        playing = element;
        player.start();
      }
      player?.tick();
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      player?.dispose();
    },
  };
}
