/**
 * Words for the moves whose data string does not say what a hit really does, or has a legacy slip (KNOWN-BUGS
 * `description-typos`): one source for the hero panel, the hero detail screen, the lessons and the Guide. `src/core` keeps the
 * legacy strings, which tests pin.
 */

/** Ice Shock and Steal Health still hit a faded hero (docs/legacy/KNOWN-BUGS.md), so it is never "every attack". */
const SEE_THROUGH_NOTE = 'Become translucent (shots and most strikes go through you)';

const NOTES: Readonly<Record<string, string>> = {
  fade: SEE_THROUGH_NOTE,
  'translucent-flame': SEE_THROUGH_NOTE,
  fireball: 'Projectile grows in width and increases the amount of damage done over distance',
  'sonar-blast': 'Projectile grows in width but decreases the amount of damage done over distance',
  hurricane: 'Melee attack that moves with the player and inflicts damage when the opponent is inside the hurricane',
  'ice-blast': "Inflicts damage and reduces the opponent's speed",
};

/** The note to show for `abilityId` in place of its data string, if it needs one. */
export const abilityNote = (abilityId: string): string | undefined => NOTES[abilityId];

/** Fireball leaves the hand at this share of its data damage and grows in flight (sim/systems/projectile.ts). */
export const FIREBALL_START = 0.25;

/** `upClose`: the figure, with its unit when the line around it does not name one. */
export const fireballDamageWords = (upClose: string): string => `about ${upClose} up close, more the farther it goes`;
