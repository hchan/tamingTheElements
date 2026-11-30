import type Phaser from 'phaser';
import type { CcTracker } from './cc-fx';

/**
 * The overlay view (cc-view.ts, a lazy chunk) owns one CcTracker per Arena; the pose layer reads the same resolved states
 * (kind, hold, release) to pose the body. This tiny module is the hand-over, so neither imports the other.
 */
const trackers = new WeakMap<Phaser.Scene, CcTracker>();

export function shareCcTracker(arena: Phaser.Scene, t: CcTracker): void {
  trackers.set(arena, t);
}

export function sharedCcTracker(arena: Phaser.Scene): CcTracker | undefined {
  return trackers.get(arena);
}
