import type { SimEvent } from '@core/index';

interface Seen {
  /** `source:kind:seq` ids the session currently holds for the tick. */
  readonly ids: Set<string>;
  /** Per `source:kind`: how many of those ids there are, and how many events were passed on. */
  readonly groups: Map<string, { held: number; shown: number }>;
}

const group = (e: SimEvent): string => `${String(e.sourceId)}:${String(e.kind)}`;
const id = (e: SimEvent): string => `${group(e)}:${String(e.seq)}`;

/**
 * Under rollback the session re-emits an event whose payload changed (a correction) under the same stable id, and one whose
 * `seq` moved (a corrected input added an earlier event in the tick) under a new id while retracting the old one. Sounds and
 * effects must not play twice, so a tick passes on only as many events of one source and kind as it has not yet shown; a
 * retracted event cannot be un-played. Ticks older than `keep` are forgotten (corrections arrive within the rollback window).
 */
export class PlayOnce {
  private readonly seen = new Map<number, Seen>();
  constructor(private readonly keep = 16) {}

  /** The events not shown before; the input array itself when nothing was a repeat. `retracted`: the ids the session withdrew. */
  fresh(events: readonly SimEvent[], retracted: readonly SimEvent[] = []): readonly SimEvent[] {
    for (const e of retracted) {
      const at = this.seen.get(e.tick);
      if (at?.ids.delete(id(e))) {
        const g = at.groups.get(group(e));
        if (g) g.held--;
      }
    }
    let out: SimEvent[] | undefined;
    for (let i = 0; i < events.length; i++) {
      const e = events[i] as SimEvent;
      if (this.show(e)) out?.push(e);
      else out ??= events.slice(0, i);
    }
    if (events.length > 0) {
      const newest = (events[events.length - 1] as SimEvent).tick;
      for (const t of this.seen.keys()) if (t < newest - this.keep) this.seen.delete(t);
    }
    return out ?? events;
  }

  private show(e: SimEvent): boolean {
    let at = this.seen.get(e.tick);
    if (at === undefined) {
      at = { ids: new Set(), groups: new Map() };
      this.seen.set(e.tick, at);
    }
    if (at.ids.has(id(e))) return false;
    at.ids.add(id(e));
    let g = at.groups.get(group(e));
    if (g === undefined) {
      g = { held: 0, shown: 0 };
      at.groups.set(group(e), g);
    }
    g.held++;
    if (g.held <= g.shown) return false;
    g.shown++;
    return true;
  }
}
