/**
 * Pure per-frame collector for the bench support HUD feed: accumulates raw bench support events (the injected
 * `RawBenchSupport` shape; the sim emits none yet), drops the ones past the marker window, and builds the
 * `HudPortraits.benchMarkers[team][slot]` grid for a tick. No Phaser, no DOM, no sim state.
 */
import { MARKER_TICKS, benchMarkers, type BenchSupportEvent, type SupportMarker } from './bench-support-markers';
import { toBenchSupportEvents, type RawBenchSupport } from './bench-support-events';

const BENCH_TEAMS = 2;
const BENCH_SLOTS = 4;

export class BenchSupportFeed {
  private events: BenchSupportEvent[] = [];

  /** Adds this frame's raw events (unknown effects, bad slots and empty amounts are dropped by the adapter). */
  push(raw: readonly RawBenchSupport[]): void {
    if (raw.length) this.events = [...this.events, ...toBenchSupportEvents(raw)];
  }

  /** Forgets events whose marker window has ended at `tick`; events from the future (tick went backwards, rematch) go too. */
  prune(tick: number): void {
    this.events = this.events.filter((e) => e.tick <= tick && tick - e.tick < MARKER_TICKS);
  }

  /** Number of events still held. */
  get size(): number {
    return this.events.length;
  }

  clear(): void {
    this.events = [];
  }

  /** Moves the held numbers to their heroes' chips after a tag: `to` gives an old slot's new one, undefined once that hero left the bench. */
  reslot(to: (team: number, slot: number) => number | undefined): void {
    this.events = this.events.flatMap((e) => {
      const slot = to(e.team, e.slot);
      return slot === undefined ? [] : [{ ...e, slot }];
    });
  }

  /** The marker grid `[team][slot]` at `tick` (prunes first). Empty rows when nothing is live, so callers can assign it directly. */
  markers(tick: number, reducedMotion: boolean): SupportMarker[][][] {
    this.prune(tick);
    const grid: SupportMarker[][][] = [];
    for (let team = 0; team < BENCH_TEAMS; team++) {
      const row: SupportMarker[][] = [];
      for (let slot = 0; slot < BENCH_SLOTS; slot++) row.push(this.events.length ? benchMarkers(this.events, team, slot, tick, reducedMotion) : []);
      grid.push(row);
    }
    return grid;
  }
}
