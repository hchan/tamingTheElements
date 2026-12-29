import type Phaser from 'phaser';
import type { SimEvent } from '@core/index';
import { PlayOnce } from './play-once';

const WITHDRAWN = 'tte-withdrawn';
const RETRACTED = 'tte-retracted';

/** As `onWithdrawn`, but with every event the rollback took back, also the short ones that leave nothing on screen. */
export function onRetracted(scene: Phaser.Scene, undo: (gone: readonly SimEvent[]) => void): () => void {
  scene.events.on(RETRACTED, undo);
  return () => { scene.events.off(RETRACTED, undo); };
}

/** Calls `undo` with the shown events an online rollback took back in the Arena `scene`; the caller runs the returned off in its teardown. */
export function onWithdrawn(scene: Phaser.Scene, undo: (gone: readonly SimEvent[]) => void): () => void {
  scene.events.on(WITHDRAWN, undo);
  return () => { scene.events.off(WITHDRAWN, undo); };
}

/** The online PlayOnce: what it takes back goes to the hit effects and to every `onWithdrawn` view of `scene`. */
export function rollbackPlayOnce(scene: Phaser.Scene, fx: () => { withdraw?(gone: readonly SimEvent[]): void } | undefined): PlayOnce {
  return new PlayOnce(undefined, (gone) => {
    fx()?.withdraw?.(gone);
    scene.events.emit(WITHDRAWN, gone);
  }, (gone) => { scene.events.emit(RETRACTED, gone); });
}
