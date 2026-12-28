import { TICK_MS, type RenderView } from '@core/index';
import { mustWork } from '../scenes/arena-faults';
import { concedeReading } from './ai-concede-reading';

/**
 * AI concede trigger (Archon II "the AI concedes a hopeless fight").
 * Pure and deterministic: time comes from the caller's `ms`, no clocks.
 * `mountAiConcede` wires it to a scene (opt-in `aiConcede` launch option, vs-AI only).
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

interface ConcedeOptions {
  readonly aiPct?: number;
  readonly foePct?: number;
  readonly holdMs?: number;
}

interface ConcedeWatch {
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

/** The slice of a Phaser scene event emitter the mount needs. */
interface ConcedeEvents {
  on(event: 'postupdate', fn: (time: number, delta: number) => void): unknown;
  off(event: 'postupdate', fn: (time: number, delta: number) => void): unknown;
  once(event: 'shutdown' | 'destroy', fn: () => void): unknown;
}

/**
 * Wires the watch to a scene: each `postupdate` reads the view (team 1 is the AI) and, once the AI has given up, calls
 * `onConcede` exactly once. Time is the sim tick, so a held sim (pause dialog, hidden tab) does not count. Returns the unmount.
 */
export function mountAiConcede(events: ConcedeEvents, view: RenderView, onConcede: () => void, opts: ConcedeOptions = {}): () => void {
  const watch = createConcedeWatch(opts);
  let fired = false;
  const tick = (): void => {
    if (fired) return;
    const r = concedeReading(view, 1, view.tick * TICK_MS);
    if (r && watch.step(r)) {
      fired = true;
      off();
      mustWork('the results could not open', onConcede);
    }
  };
  const off = (): void => {
    events.off('postupdate', tick);
  };
  events.on('postupdate', tick);
  events.once('shutdown', off);
  events.once('destroy', off);
  return off;
}
