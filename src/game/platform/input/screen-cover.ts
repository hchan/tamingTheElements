/**
 * True while a notice covers the whole screen (`data-pad-cover`, as "The graphics stopped." in boot/game-guard.ts). What
 * reads the gamepad or keys for itself stands down then: the player cannot see what it would do.
 */
export function screenCovered(): boolean {
  return typeof document !== 'undefined' && 'querySelector' in document && document.querySelector('[data-pad-cover]') !== null;
}
