/**
 * Crowd-control diminishing-returns tracker (ideas/brainstorm/cc-dr-view-indicator). Pure and read-only: it folds the
 * `ccStarted` and `ccResisted` events of the sim into the DR level of each victim per bucket, as the sim's hidden ward
 * does (one ward per victim; the buckets share its expiry). It is a stop-gap until the render view carries the level:
 * it misses events skipped on a rewind or a spectator join, so callers `reset()` on a new round or a resync.
 */

import { CC_DR_RESET_TICKS } from '../platform/cc-dr-window';

/** Copy of core `CC_DR_RESET_TICKS`, shared with src/ui via platform; tests/repo/cc-dr-tracker-drift.test.ts pins it. */
export { CC_DR_RESET_TICKS };
/** Copies of `SimEventKind.ccStarted` and `.ccResisted` (src/core/sim/events.ts), pinned by the same drift test. */
export const CC_STARTED_KIND = 79;
export const CC_RESISTED_KIND = 81;
/** Copy of `CcResist.immune`. */
const RESIST_IMMUNE = 0;
/** Buckets by `CcKind` (index = kind; 0 none): disorient, incapacitate, stun, silence (`CcBucket`). */
const KIND_BUCKET = [-1, 0, 1, 2, 3] as const;
export const CC_BUCKETS = 4;

/** The event fields the tracker reads (a `SimEvent` fits). */
interface CcEventLike {
  readonly kind: number;
  readonly tick: number;
  readonly id?: number;
  readonly cc?: number;
  readonly ticks?: number;
  readonly reason?: number;
  /** `ccStarted.level`: the DR level before the hit (0 full, 1 half). */
  readonly level?: number;
}

/** A bucket's DR state: level 0 full, 1 half, 2 immune; `ticksLeft` until the ward lapses (0 at level 0). */
export interface CcDrState {
  readonly level: 0 | 1 | 2;
  readonly ticksLeft: number;
}

interface Ward {
  expire: number;
  readonly levels: number[];
}

const NONE: CcDrState = { level: 0, ticksLeft: 0 };

export class CcDrTracker {
  private readonly wards = new Map<number, Ward>();

  /** Forgets everything (new round, rewind, spectator join). */
  reset(): void {
    this.wards.clear();
  }

  /** Feeds one sim event; others are ignored. */
  onEvent(e: CcEventLike): void {
    if (e.kind !== CC_STARTED_KIND && e.kind !== CC_RESISTED_KIND) return;
    const id = e.id;
    const bucket = KIND_BUCKET[e.cc ?? 0] ?? -1;
    if (id === undefined || bucket < 0) return;
    let w = this.wards.get(id);
    if (w !== undefined && e.tick >= w.expire) {
      this.wards.delete(id);
      w = undefined;
    }
    if (e.kind === CC_STARTED_KIND) {
      w ??= { expire: 0, levels: [0, 0, 0, 0] };
      // The event carries the level before the hit; the ward then holds level + 1 (capped at immune).
      w.levels[bucket] = Math.min(2, (e.level ?? 0) + 1);
      w.expire = Math.max(w.expire, e.tick + (e.ticks ?? 0) + CC_DR_RESET_TICKS);
      this.wards.set(id, w);
    } else if (e.reason === RESIST_IMMUNE) {
      // Immune refusals never refresh the ward; when its start was missed, assume the full window from now.
      if (w === undefined) {
        w = { expire: e.tick + CC_DR_RESET_TICKS, levels: [0, 0, 0, 0] };
        this.wards.set(id, w);
      }
      w.levels[bucket] = 2;
    }
  }

  /** The DR state of `victim`'s `bucket` (a `CcBucket`) at `tick`. */
  state(victim: number, bucket: number, tick: number): CcDrState {
    const w = this.wards.get(victim);
    if (w === undefined || tick >= w.expire) return NONE;
    const level = w.levels[bucket] ?? 0;
    return level === 0 ? NONE : { level: level === 1 ? 1 : 2, ticksLeft: w.expire - tick };
  }
}
