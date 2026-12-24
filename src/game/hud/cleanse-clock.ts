import type { RenderView, SimEvent } from '@core/index';
import { SimEventKind } from '@core/index';

/**
 * The Cleanse box's cooldown. The ready tick is the sim's own (`RenderView.gameClock.cleanseReadyAt`), on the game clock that
 * hit-stop, super freezes and KO slow motion hold; it is the same for a live match, a replay and an online match. The `cleanse`
 * events the view receives give the length of the cooldown for the box's sweep: while magic is on the self Cleanse locks for
 * the view's `magicCleanse` ticks, and the partner Cleanse keeps the full cooldown. A view without a `gameClock` (a test stub)
 * counts the ready tick from the events instead. Presentation only; nothing feeds back into the sim.
 */

import { CLEANSE_COOLDOWN } from '../platform/cleanse-info';

export { CLEANSE_COOLDOWN };

export class CleanseClock {
  private readonly readyAt = new Map<number, number>();
  private readonly total = new Map<number, number>();
  private readonly magic: () => RenderView['magicCleanse'];
  private readonly clock: () => RenderView['gameClock'];
  private round = -1;
  private last = 0;

  constructor(magic: () => RenderView['magicCleanse'] = () => undefined, clock: () => RenderView['gameClock'] = () => undefined) {
    this.magic = magic;
    this.clock = clock;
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
    return Math.max(0, (this.clock()?.cleanseReadyAt(id) ?? this.readyAt.get(id) ?? 0) - tick);
  }
}

const clocks = new WeakMap<RenderView, CleanseClock>();

/** The one clock of a render view. */
export function cleanseClockOf(view: RenderView): CleanseClock {
  let c = clocks.get(view);
  if (!c) {
    c = new CleanseClock(() => view.magicCleanse, () => view.gameClock);
    clocks.set(view, c);
  }
  return c;
}
