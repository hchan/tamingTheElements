import { SimEventKind, type SimEvent } from '@core/index';

/** Stable id of a sim event: (tick, sourceId, kind, seq). */
export function eventKey(e: SimEvent): string {
  return `${String(e.tick)}:${String(e.sourceId)}:${String(e.kind)}:${String(e.seq)}`;
}

/**
 * What a rollback can change under the same id that makes it another happening: who won a round or match, and why a Snag
 * event was sent (rooted, guarded, ...). Other payload changes (amounts, positions) are the same happening.
 */
function verdict(e: SimEvent): number | undefined {
  if (e.kind === SimEventKind.roundEnded || e.kind === SimEventKind.matchEnded) return e['winner'];
  return e.kind === SimEventKind.snag ? e['reason'] : undefined;
}

/**
 * Bounded set of seen event ids (oldest evicted first), so replayed or re-delivered events fire once. An event is skipped
 * only when that very one was seen: online, a rollback hands on an event late, behind newer ones.
 */
export class EventDeduper {
  /** Seen event id to the `verdict` it last carried. */
  private readonly seen = new Map<string, number | undefined>();

  constructor(private readonly capacity = 512) {}

  /** True the first time an event id is offered (or its verdict changed), false for repeats still inside the window. */
  firstSeen(e: SimEvent): boolean {
    const key = eventKey(e);
    const now = verdict(e);
    if (this.seen.has(key) && this.seen.get(key) === now) return false;
    this.seen.set(key, now);
    if (this.seen.size > this.capacity) {
      const oldest = this.seen.keys().next();
      if (!oldest.done) this.seen.delete(oldest.value);
    }
    return true;
  }

  /** The id may fire again (a rollback took the event back). */
  forget(e: SimEvent): void {
    this.seen.delete(eventKey(e));
  }

  get size(): number {
    return this.seen.size;
  }

  clear(): void {
    this.seen.clear();
  }
}
