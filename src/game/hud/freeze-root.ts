/**
 * Which roots are a Freeze (with magic on, water's Element) and which a Snag. The sim holds both in the same root field,
 * so the view reads it from the events: with magic on water's `elementalCast` is sent only when its Freeze lands, straight
 * after that root's `snag` event (core systems/arcade/elemental.ts). With magic off a water cast is a self Cleanse, never a
 * root. Presentation only; nothing feeds back into the sim.
 */
import { SimEventKind, SnagEvent, type RenderView, type SimEvent } from '@core/index';

/** The weather kind of water, as `elementalCast.element` carries it. */
const WATER = 2;

/** Whether the `snag` rooted event `root` of this batch is a Freeze. Only meaningful in a match with magic on. */
export function isFreezeRoot(root: SimEvent, events: readonly SimEvent[]): boolean {
  return events.some((e) => e.kind === SimEventKind.elementalCast && e['element'] === WATER && e.sourceId === root.sourceId && e.tick === root.tick && e.seq === root.seq + 1);
}

export class FreezeRoots {
  private readonly frozen = new Set<number>();
  private readonly magic: () => boolean;

  constructor(magic: () => boolean) {
    this.magic = magic;
  }

  /** Records each new or ended root of one tick's batch. */
  consume(events: readonly SimEvent[]): void {
    for (const e of events) this.record(e, events);
  }

  /** Records one event of the batch `events`; true when it starts or ends a Freeze root (so it is no rope's doing). */
  record(e: SimEvent, events: readonly SimEvent[]): boolean {
    if (e.kind !== SimEventKind.snag || e['reason'] === SnagEvent.guarded) return false; // a guarded rope leaves a standing root alone
    const id = e['id'] ?? -1;
    const rooted = e['reason'] === SnagEvent.rooted;
    if (rooted && this.magic() && isFreezeRoot(e, events)) {
      this.frozen.add(id);
      return true;
    }
    const ended = this.frozen.delete(id);
    return ended && !rooted; // a rope that takes over is a rope
  }

  /** Whether hero `id`'s latest root is a Freeze (read it only while the hero is rooted). */
  has(id: number): boolean {
    return this.frozen.has(id);
  }
}

const roots = new WeakMap<RenderView, FreezeRoots>();

/** The one record of a render view. */
export function freezeRootsOf(view: RenderView): FreezeRoots {
  let r = roots.get(view);
  if (!r) {
    r = new FreezeRoots(() => view.magicCleanse !== undefined);
    roots.set(view, r);
  }
  return r;
}
