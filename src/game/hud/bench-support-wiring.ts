/**
 * View-only wiring of the bench support HUD: an entity-id to bench-slot resolver built from the RenderView, and the
 * per-tick feed step that maps sim events onto `BenchSupportFeed`. The slot index matches `collectSide` (the order the
 * bench chips are drawn in: benched or knocked-out characters of a team in `forEachCharacter` order).
 * No Phaser, no DOM, no sim state writes.
 */
import { EntityFlag, SimEventKind, type RenderView, type SimEvent } from '@core/index';
import type { BenchSupportFeed } from './bench-support-feed';
import { simEventsToBenchSupport, type BenchSlotResolver } from './bench-support-sim-events';

type CharacterWalk = Pick<RenderView, 'forEachCharacter'>;

/** Each team's bench, entity ids in chip order. */
function benchOrder(view: CharacterWalk): number[][] {
  const order: number[][] = [[], []];
  view.forEachCharacter((c) => {
    if ((c.flags & (EntityFlag.benched | EntityFlag.dead)) !== 0) order[c.team]?.push(c.id);
  });
  return order;
}

function resolverOf(order: readonly (readonly number[])[]): BenchSlotResolver {
  return (id) => {
    for (const [team, ids] of order.entries()) {
      const benchSlot = ids.indexOf(id);
      if (benchSlot >= 0) return { team, benchSlot };
    }
    return undefined;
  };
}

/** Which bench slot an entity holds right now; undefined for the active hero, unknown ids and non-characters. */
export function benchSlotResolver(view: CharacterWalk): BenchSlotResolver {
  return resolverOf(benchOrder(view));
}

/**
 * One sim step: bench support events of this tick go into the feed. Skips the walk when there is nothing to map.
 * Stateless form: resolves against the view as it is now (after the step).
 */
export function feedBenchSupport(feed: BenchSupportFeed | undefined, view: CharacterWalk | undefined, events: readonly SimEvent[]): void {
  if (!feed || !view || events.length === 0) return;
  feed.push(simEventsToBenchSupport(events, benchSlotResolver(view)));
}

/**
 * Feeds bench support events resolved against the bench order from BEFORE the tick step. A heal or cleanse that lands in
 * the same tick as a tag swap names the hero that was benched when it happened; the view read after the step would
 * already show the swapped order. The bench order after this tick becomes the resolver of the next one.
 * A number already on a chip follows its hero when a tag reorders the bench. A new round forgets them all.
 */
export class BenchSupportStep {
  private before: number[][] | undefined;

  feed(feed: BenchSupportFeed | undefined, view: CharacterWalk | undefined, events: readonly SimEvent[]): void {
    if (!feed || !view) { this.before = undefined; return; }
    const after = benchOrder(view);
    const before = this.before;
    if (events.some((e) => e.kind === SimEventKind.roundStarted)) feed.clear();
    else if (before) feed.reslot((team, slot) => {
      const at = after[team]?.indexOf(before[team]?.[slot] ?? -1) ?? -1;
      return at < 0 ? undefined : at;
    });
    if (events.length > 0) feed.push(simEventsToBenchSupport(events, resolverOf(before ?? after)));
    this.before = after;
  }
}
