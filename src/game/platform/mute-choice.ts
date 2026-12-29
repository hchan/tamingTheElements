import { orPageStorage } from './storage/local-save-store';
import { SFX_MUTE_KEY } from './mute-key';

/** The saved mute choice (Ctrl-M in a fight, Unmute on Settings), read by every sound player. */
export function readMuted(storage: Pick<Storage, 'getItem'> | undefined): boolean {
  try {
    return orPageStorage(storage).getItem(SFX_MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeMuted(muted: boolean, storage: Pick<Storage, 'setItem'> | undefined): void {
  try {
    orPageStorage(storage).setItem(SFX_MUTE_KEY, muted ? '1' : '0');
  } catch {
    // a refused write keeps the choice for this session only
  }
}
