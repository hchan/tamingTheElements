import manifest from '../assets/manifest.generated.json';
import { orPageStorage } from '../platform/storage/local-save-store';
import { readVolumes } from '../platform/volume-setting';
import { AudioManager, type AudioContextLike } from './audio-manager';
import { SFX_MUTE_KEY } from './mute-key';
import { sharedTail, type TailPlayer } from './sfx';

export const MUTE_STORAGE_KEY = SFX_MUTE_KEY;

export interface GestureTarget {
  addEventListener(type: string, listener: () => void, options?: { capture?: boolean }): void;
  removeEventListener(type: string, listener: () => void, options?: { capture?: boolean }): void;
}

interface MiniStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const GESTURES = ['pointerdown', 'keydown', 'touchstart'] as const;

/**
 * Unlocks audio on the first user gesture (browsers keep a new AudioContext suspended until then), then
 * stops listening. Returns a disposer that removes any listener still registered.
 */
export function unlockOnFirstGesture(audio: Pick<AudioManager, 'unlock' | 'isUnlocked'>, target: GestureTarget): () => void {
  const done = (): void => {
    let result: Promise<void> | void;
    try {
      result = audio.unlock();
    } catch {
      return;
    }
    // A failed resume resets isUnlocked, so keep listening and let the next gesture retry.
    void Promise.resolve(result).then(() => {
      if (audio.isUnlocked) dispose();
    });
  };
  let disposed = false;
  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    for (const g of GESTURES) target.removeEventListener(g, done, { capture: true });
  };
  for (const g of GESTURES) target.addEventListener(g, done, { capture: true });
  return dispose;
}

export function readMuted(storage: Pick<MiniStorage, 'getItem'> | undefined): boolean {
  try {
    return orPageStorage(storage).getItem(MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export interface ArenaAudio {
  readonly audio: AudioManager;
  dispose(): void;
}

interface ArenaAudioDeps {
  readonly ctx: AudioContextLike | undefined;
  /** Decoded buffer for a manifest sound id, if loaded. */
  readonly buffer: (id: string) => unknown;
  readonly gestures: GestureTarget;
  readonly storage?: MiniStorage;
  /** The page-long player for the match-end sound (tests inject one). */
  readonly tail?: TailPlayer;
}

/**
 * Builds the battle's AudioManager from the sounds Phaser already loaded and decoded, restores the saved mute
 * choice and unlocks: at once when the browser already runs audio (a menu click led here), else on the first
 * gesture. Stops the last battle's match-end sound. Returns undefined when the browser has no Web Audio.
 */
export function createArenaAudio(deps: ArenaAudioDeps): ArenaAudio | undefined {
  if (!deps.ctx) return undefined;
  const buffers = new Map<string, unknown>();
  for (const s of manifest.sounds) {
    const b = deps.buffer(s.id);
    if (b !== undefined && b !== null) buffers.set(s.id, b);
  }
  const storage = deps.storage;
  const tail = deps.tail ?? sharedTail;
  tail.stop();
  const audio = new AudioManager({
    ctx: deps.ctx,
    buffers,
    tail: tail.play,
    muted: readMuted(storage),
    onMuteChange: (m) => {
      try {
        orPageStorage(storage).setItem(MUTE_STORAGE_KEY, m ? '1' : '0');
      } catch {
        // mute still applies for this session
      }
    },
  });
  const vol = readVolumes(storage);
  audio.setBusVolume('music', vol.music);
  audio.setBusVolume('sfx', vol.sfx);
  const off = unlockOnFirstGesture(audio, deps.gestures);
  if (deps.ctx.state === 'running') void audio.unlock();
  return {
    audio,
    dispose: () => {
      off();
      audio.dispose();
    },
  };
}
