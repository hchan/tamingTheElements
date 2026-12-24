import type { RenderView, SimEvent } from '@core/index';
import { SimEventKind } from '@core/index';

/**
 * The Cleanse box's cooldown, read from the `cleanse` events the view already receives. `RenderActionBar` carries no Cleanse data
 * (the sim keeps `cleanseReadyAt` per character and the AI reads it through `ArcadeView.cleanseIn`), so the view counts the 10 s
 * itself from the cast. It is the same for a live match, a replay and an online match: every cast is an event, and a cast
 * is the only thing that moves the sim's ready tick. While magic is on the self Cleanse locks for the view's `magicCleanse`
 * ticks, counted on the game clock; the partner Cleanse keeps the full cooldown. Presentation only; nothing feeds back into the sim.
 */

import { CLEANSE_COOLDOWN } from '../platform/cleanse-info';

export { CLEANSE_COOLDOWN };

export class CleanseClock {
  private readonly readyAt = new Map<number, number>();
  private readonly total = new Map<number, number>();
  private readonly magic: () => RenderView['magicCleanse'];
  private round = -1;
  private last = 0;

  constructor(magic: () => RenderView['magicCleanse'] = () => undefined) {
    this.magic = magic;
  }

  /** Records every `cleanse` event of one tick's batch; `tick` is the game tick the batch was produced on. */
  consume(events: readonly SimEvent[], tick: number): void {
    for (const e of events) {
      if (e.kind !== SimEventKind.cleanse) continue;
      const magic = this.magic();
      // Only the partner Cleanse names a `target`; the sim books its full cooldown even with magic on.
      const total = magic === undefined || e['target'] !== undefined ? CLEANSE_COOLDOWN : magic.lockTicks;
      this.total.set(e.sourceId, total);
      this.readyAt.set(e.sourceId, (magic?.gameTick ?? tick) + total);
    }
  }

  /** Forgets every cooldown when a new round starts (or the clock runs backwards), as the sim's round reset does. */
  sync(round: number, tick: number): void {
    if (round !== this.round || tick < this.last) this.readyAt.clear();
    this.round = round;
    this.last = tick;
  }

  /** The length of hero `id`'s latest Cleanse cooldown, for the box's sweep. */
  totalOf(id: number): number {
    return this.total.get(id) ?? CLEANSE_COOLDOWN;
  }

  /** Game ticks until hero `id` may cleanse again (0: now). */
  leftIn(id: number, tick: number): number {
    return Math.max(0, (this.readyAt.get(id) ?? 0) - tick);
  }
}

const clocks = new WeakMap<RenderView, CleanseClock>();

/** The one clock of a render view. */
export function cleanseClockOf(view: RenderView): CleanseClock {
  let c = clocks.get(view);
  if (!c) {
    c = new CleanseClock(() => view.magicCleanse);
    clocks.set(view, c);
  }
  return c;
}
