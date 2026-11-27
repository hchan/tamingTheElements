import type { SimEvent } from '../sim/events';

function sameEvent(a: SimEvent, b: SimEvent): boolean {
  for (const k in a) if (a[k] !== b[k]) return false;
  for (const k in b) if (!(k in a)) return false;
  return true;
}

/** Rollback event de-duplication: events already shown per unconfirmed tick, with recycled buffers (no per-tick allocation). */
export class EventSurface {
  /** Events already surfaced per unconfirmed tick, for de-duplication. */
  private readonly delivered = new Map<number, SimEvent[]>();
  /** Recycled per-tick event buffers and the match flags of the current `surface` call. */
  private readonly eventPool: SimEvent[][] = [];
  private readonly matched: boolean[] = [];

  constructor(private readonly rbWindow: number) {}

  get(tick: number): SimEvent[] | undefined {
    return this.delivered.get(tick);
  }

  /** De-duplicates by stable event id: only new or changed events reach `out`; vanished ones go to `retracted`. */
  surface(
    tick: number,
    evs: readonly SimEvent[],
    out: SimEvent[],
    retracted: SimEvent[],
  ): void {
    const prev = this.delivered.get(tick);
    const m = this.matched;
    if (prev === undefined) {
      for (const e of evs) out.push(e);
    } else {
      m.length = prev.length;
      m.fill(false);
      for (const e of evs) {
        let j = -1;
        for (let k = 0; k < prev.length; k++) {
          const o = prev[k] as SimEvent;
          if (!m[k] && o.sourceId === e.sourceId && o.kind === e.kind && o.seq === e.seq) {
            j = k;
            break;
          }
        }
        if (j < 0) out.push(e);
        else {
          m[j] = true;
          if (!sameEvent(prev[j] as SimEvent, e)) out.push(e);
        }
      }
      for (let k = 0; k < prev.length; k++) if (!m[k]) retracted.push(prev[k] as SimEvent);
    }
    const buf = prev ?? this.eventPool.pop() ?? [];
    buf.length = 0;
    for (const e of evs) buf.push(e);
    this.delivered.set(tick, buf);
  }

  /** Forgets the events shown for a tick (returns the buffer to the pool); the caller reads them first. */
  release(tick: number): void {
    const buf = this.delivered.get(tick);
    if (buf === undefined) return;
    this.delivered.delete(tick);
    buf.length = 0;
    if (this.eventPool.length < this.rbWindow + 4) this.eventPool.push(buf);
  }
}
