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

/** Which bench slot an entity holds right now; undefined for the active hero, unknown ids and non-characters. */
export function benchSlotResolver(view: CharacterWalk): BenchSlotResolver {
  const slots = new Map<number, { team: number; benchSlot: number }>();
  const next = [0, 0];
  view.forEachCharacter((c) => {
    if ((c.flags & (EntityFlag.benched | EntityFlag.dead)) === 0) return;
    const slot = next[c.team] ?? 0;
    next[c.team] = slot + 1;
    slots.set(c.id, { team: c.team, benchSlot: slot });
  });
  return (id) => slots.get(id);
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
 * A new round forgets the markers still on the chips.
 */
export class BenchSupportStep {
  private before: BenchSlotResolver | undefined;

  feed(feed: BenchSupportFeed | undefined, view: CharacterWalk | undefined, events: readonly SimEvent[]): void {
    if (!feed || !view) { this.before = undefined; return; }
    const after = benchSlotResolver(view);
    if (events.some((e) => e.kind === SimEventKind.roundStarted)) feed.clear();
    if (events.length > 0) feed.push(simEventsToBenchSupport(events, this.before ?? after));
    this.before = after;
  }
}
