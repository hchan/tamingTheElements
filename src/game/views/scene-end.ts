import type Phaser from 'phaser';

/** Runs `off` once when the scene shuts down or is destroyed (registers shutdown, then destroy). */
export function onSceneEnd(scene: Pick<Phaser.Scene, 'events'>, off: () => void): void {
  scene.events.once('shutdown', off).once('destroy', off);
}
