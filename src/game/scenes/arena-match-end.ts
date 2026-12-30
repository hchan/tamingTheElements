import { SimEventKind, type SimEvent } from '../../core';
import { STAGE_FADE_MS } from './scene-wipe';

/** Beat between the final blow and the results route; the match result card is up for all of it, so it is long enough to read. */
const END_DELAY_MS = 1600;

interface MatchEndOutcome {
  /** The sim's `matchEnded` event, absent when only the online session's tick limit ended the match. */
  readonly over: SimEvent | undefined;
}

/**
 * Whether this tick ended the match. Online only: the session's tick limit stops the match without a sim `matchEnded`
 * (a draw, or the session's winner), which counts as a time-out. A session that is out of step on that same tick (the last
 * hash differs) has no end: its winner is one side's word only, and the desync line stands.
 */
export function detectMatchEnd(events: readonly SimEvent[], session: { readonly status: string } | undefined): MatchEndOutcome | undefined {
  if (session?.status === 'desync') return undefined;
  const over = events.find((e) => e.kind === SimEventKind.matchEnded);
  const timedOut = !over && session !== undefined && session.status === 'ended';
  if (!over && !timedOut) return undefined;
  return { over };
}

export interface MatchEndSchedule {
  readonly setTimeout: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  readonly clearTimeout: (handle: ReturnType<typeof setTimeout>) => void;
  readonly onEnd: () => void;
  readonly fadeOut: () => void;
  /** World Tour: fade to black over the last STAGE_FADE_MS of the delay. */
  readonly stageFade: boolean;
  readonly cleanups: (() => void)[];
}

/**
 * Wall clock, not the scene clock: Phaser caps a frame's delta at 200 ms, so under a slow (software) renderer the scene
 * clock runs several times slower than real time and the results could take many seconds to arrive.
 */
export function scheduleMatchEnd(o: MatchEndSchedule): void {
  // Call the timers unbound: the browser's native setTimeout throws "Illegal invocation" when `this` is this options object.
  const { setTimeout: set, clearTimeout: clear } = o;
  const t = set(o.onEnd, END_DELAY_MS);
  o.cleanups.push(() => { clear(t); });
  if (o.stageFade) {
    const f = set(o.fadeOut, END_DELAY_MS - STAGE_FADE_MS);
    o.cleanups.push(() => { clear(f); });
  }
}
