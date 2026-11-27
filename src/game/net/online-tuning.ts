/**
 * Client-side online feel tuning (one module; tests import it).
 *
 * The relay's MATCH_START suggests `inputDelay` (measured live 2026-11-22: 4 with batchEvery 3). Each input tick of delay is
 * 20 ms of lag between a key press and the move on screen (arithmetic, 50 Hz). Rollback (ROLLBACK_WINDOW) hides late remote
 * input, so the client keeps its own delay low and lets the session raise it on stalls (adaptive, up to maxInputDelay).
 * Owner, 2026-11-22: "I want very responsive"; 2026-11-27: "movement still doesn't feel smooth or is slow". Stalls freeze the game, which
 * feels worse than 40 ms of extra lag. Measurement (harness, 1000 ticks, batchEvery 3): stalls at delay 2/3/4 = typical 8/8/2,
 * bad 169/42/19. So the client now starts at the relay's 4 (80 ms) instead of 2 (40 ms).
 */
export const ONLINE_MAX_START_INPUT_DELAY = 4;

/** The delay the client starts with: the relay's suggestion, capped. */
export const startInputDelay = (relayDelay: number): number => Math.min(relayDelay, ONLINE_MAX_START_INPUT_DELAY);

/** Rollback-correction smoothing (view only). All three are estimates to tune by feel, not measurements. */
/** Per-frame multiplier on the leftover correction offset (0.8 fades ~90% in 10 frames, about 170 ms at 60 fps). */
export const CORRECTION_DECAY = 0.8;
/** Corrections smaller than this many px are not blended (normal one-tick motion is below it). */
export const CORRECTION_MIN_PX = 3;
/** Corrections larger than this many px are teleports (respawn, swap) and snap. */
export const CORRECTION_MAX_PX = 160;
