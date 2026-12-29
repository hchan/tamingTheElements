import type { SimEvent } from '@core/index';

/** Stable id of a sim event: (tick, sourceId, kind, seq). */
export function eventKey(e: SimEvent): string {
  return `${String(e.tick)}:${String(e.sourceId)}:${String(e.kind)}:${String(e.seq)}`;
}

/**
 * Bounded set of seen event ids (oldest evicted first), so replayed or re-delivered events fire once. An event is skipped
 * only when that very one was seen: online, a rollback hands on an event late, behind newer ones.
 */
export class EventDeduper {
  private readonly seen = new Set<string>();

  constructor(private readonly capacity = 512) {}

  /** True the first time an event id is offered, false for repeats still inside the window. */
  firstSeen(e: SimEvent): boolean {
    const key = eventKey(e);
    if (this.seen.has(key)) return false;
    this.seen.add(key);
    if (this.seen.size > this.capacity) {
      const oldest = this.seen.values().next();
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
