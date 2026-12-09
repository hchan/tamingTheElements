/**
 * AI concede trigger (Archon II "the AI concedes a hopeless fight").
 * Pure and deterministic: time comes from the caller's `ms`, no clocks.
 * Not wired to any screen yet; the Give up results path is the consumer.
 */

/** The AI team counts as hopeless while its life is strictly under this percent. */
export const CONCEDE_AI_PCT = 10;
/** The foe must be strictly over this percent of life. */
export const CONCEDE_FOE_PCT = 70;
/** The condition must hold this long, in milliseconds, without a break. */
export const CONCEDE_HOLD_MS = 6000;

export interface ConcedeReading {
  /** Monotonic match time in milliseconds. */
  readonly ms: number;
  /** Current round, 1-based. */
  readonly round: number;
  /** Final round of the match; the AI only concedes there. */
  readonly lastRound: number;
  readonly aiHpPct: number;
  readonly foeHpPct: number;
}

export interface ConcedeOptions {
  readonly aiPct?: number;
  readonly foePct?: number;
  readonly holdMs?: number;
}

export interface ConcedeWatch {
  /** Feed one reading; true once the AI should concede (latched). */
  step(reading: ConcedeReading): boolean;
}

export function createConcedeWatch(opts: ConcedeOptions = {}): ConcedeWatch {
  const aiPct = opts.aiPct ?? CONCEDE_AI_PCT;
  const foePct = opts.foePct ?? CONCEDE_FOE_PCT;
  const holdMs = opts.holdMs ?? CONCEDE_HOLD_MS;
  let since: number | null = null;
  let done = false;
  return {
    step(r) {
      if (done) return true;
      const hopeless = r.round >= r.lastRound && r.aiHpPct < aiPct && r.foeHpPct > foePct;
      if (!hopeless) {
        since = null;
        return false;
      }
      since ??= r.ms;
      if (r.ms - since >= holdMs) done = true;
      return done;
    },
  };
}
