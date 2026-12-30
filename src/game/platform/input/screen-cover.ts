/**
 * True while a notice covers the whole screen (`data-pad-cover`, as "The graphics stopped." in boot/game-guard.ts). What
 * reads the gamepad or keys for itself stands down then: the player cannot see what it would do.
 */
export function screenCovered(): boolean {
  return typeof document !== 'undefined' && 'querySelector' in document && document.querySelector('[data-pad-cover]') !== null;
}

let covers = 0;

/** A notice has just covered the screen. */
export function noteCover(): void {
  covers++;
}

/**
 * True once after each covering notice, for a reader whose frames stop under it (`screenCovered` is never seen true there):
 * what it remembers of the pad from before is stale, and what is down now is not a new press.
 */
export function createCoverWatch(): () => boolean {
  let seen = covers;
  return () => {
    const was = seen;
    seen = covers;
    return was !== seen;
  };
}
