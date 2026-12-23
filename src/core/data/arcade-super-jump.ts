import { SUPER_JUMP_COOLDOWN_TICKS } from './arcade';
import { CHARACTERS } from './characters';
import { characterId } from './ids';

/**
 * Per-hero super jump cooldown override (mvc-super-jump-per-hero-dark-1223, DARK like SUPER_JUMP_ENABLED): integer game
 * ticks keyed by character slug; a hero without an entry uses SUPER_JUMP_COOLDOWN_TICKS. A global cooldown sweep (300 to
 * 500, Hard AI, 16 seeds) was NO-GO because rokcore alone recurred past 5pp, so only rokcore has an entry.
 * Estimate until the measurement in the idea is read; changing a value after the flag goes live needs a SIM_VERSION bump.
 */
export const SUPER_JUMP_COOLDOWN_OVERRIDE_TICKS: Readonly<Record<string, number>> = Object.freeze({ rokcore: 240 });

/** `SimState.defId` (index into CHARACTERS) -> override ticks, or -1 for the global cooldown. Built once, read-only. */
const BY_DEF: Int32Array = Int32Array.from(CHARACTERS, (c) => SUPER_JUMP_COOLDOWN_OVERRIDE_TICKS[c.id] ?? -1);

/** The super jump cooldown in ticks for the character with `defId`: its override, else the global SUPER_JUMP_COOLDOWN_TICKS. */
export function superJumpCooldownTicks(defId: number): number {
  const v = BY_DEF[defId] ?? -1;
  return v >= 0 ? v : SUPER_JUMP_COOLDOWN_TICKS;
}

/** Slugs of the overrides that name no character (a test pins this empty). */
export const UNKNOWN_OVERRIDE_SLUGS: readonly string[] = Object.keys(SUPER_JUMP_COOLDOWN_OVERRIDE_TICKS).filter(
  (k) => !CHARACTERS.some((c) => c.id === characterId(k)),
);
