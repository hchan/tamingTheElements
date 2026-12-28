import type Phaser from 'phaser';

const written = new WeakMap<Phaser.GameObjects.Text, string>();

/**
 * `setColor` for a text drawn every frame: Phaser redraws the text's canvas and uploads it to the GPU on each call, changed or
 * not, so only a new colour is written. Every colour write to such a text must come through here, or the memory goes stale.
 */
export function setTextColor(t: Phaser.GameObjects.Text, color: string): Phaser.GameObjects.Text {
  if (written.get(t) !== color) {
    written.set(t, color);
    t.setColor(color);
  }
  return t;
}
