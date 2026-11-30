/**
 * Client-side online feel tuning (one module; tests import it).
 *
 * The relay's MATCH_START suggests `inputDelay` (measured live 2026-11-22: 4 with batchEvery 3). Each input tick of delay is
 * 20 ms of lag between a key press and the move on screen (arithmetic, 50 Hz). Rollback (ROLLBACK_WINDOW) hides late remote
 * input, so the client keeps its own delay low and lets the session raise it on stalls (adaptive, up to maxInputDelay).
 * Owner, 2026-11-27: "can we lower the delays". Measurement (harness, 1000 ticks, bad profile, both clients' stalls): delay 4 batch 3 = 19,
 * delay 3 batch 3 = 42, delay 3 batch 2 = 11, delay 3 batch 1 = 9, delay 2 batch 1 = 9. Sending every tick of batch removes most stalls, so
 * the client sends at most every 2 ticks (about 25 frames/s per client, estimate) and can start at delay 3 (60 ms) instead of 4 (80 ms).
 */
export const ONLINE_MAX_START_INPUT_DELAY = 3;

/** The client sends a packet at least this often (ticks); the relay's larger suggestion is capped. Lower costs more relay frames. */
export const ONLINE_MAX_BATCH_EVERY = 2;

/** The send cadence the client uses: the relay's suggestion, capped. */
export const clientBatchEvery = (relayBatch: number): number => Math.min(relayBatch, ONLINE_MAX_BATCH_EVERY);

/** The delay the client starts with: the relay's suggestion, capped. */
export const startInputDelay = (relayDelay: number): number => Math.min(relayDelay, ONLINE_MAX_START_INPUT_DELAY);

/** Rollback-correction smoothing (view only). All three are estimates to tune by feel, not measurements. */
/** Per-frame multiplier on the leftover correction offset (0.8 fades ~90% in 10 frames, about 170 ms at 60 fps). */
export const CORRECTION_DECAY = 0.8;
/** Corrections smaller than this many px are not blended (normal one-tick motion is below it). */
export const CORRECTION_MIN_PX = 3;
/** Corrections larger than this many px are teleports (respawn, swap) and snap. */
export const CORRECTION_MAX_PX = 160;

/**
 * Wall-time cap per rendered frame and ticks run per frame for an ONLINE match. The offline driver caps a frame at 250 ms and 5 ticks
 * (a stalled tab is forgiven). Online that cap makes the sim render-rate bound: a starved page at 1.5 fps (measured 2026-11-26, two
 * software-rendered pages) ran at most 5 ticks per frame, about 7 ticks/s against 50 needed, so a 300-tick match took 22 to 58 s, and the
 * peer, waiting on our inputs beyond its rollback window, stalled and gave up ("Connection lost"). Online we repay up to 1 s (50 ticks).
 */
export const ONLINE_MAX_FRAME_MS = 1000;
export const ONLINE_MAX_STEPS_PER_FRAME = 50;

/** Driver limits for a match: no fields keep the driver defaults (offline). */
export const driverLimits = (online: boolean): { maxFrameMs?: number; maxStepsPerFrame?: number } =>
  online ? { maxFrameMs: ONLINE_MAX_FRAME_MS, maxStepsPerFrame: ONLINE_MAX_STEPS_PER_FRAME } : {};
