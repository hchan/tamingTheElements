import { ROLLBACK_WINDOW } from '@core/index';

/**
 * Casts with no sim event, read from the action bars: a slot's ready tick that rose is a cast. An online rollback can take a
 * cast out and put it back a few ticks away; two real casts of one slot are a whole cooldown apart, which is longer than a
 * rollback reaches, so only the first counts. The first sight of a slot is silent.
 */
export class CastEdge<K> {
  private readonly seen = new Map<K, number>();
  private readonly counted = new Map<K, number>();

  /** True when this reading is a new cast of the slot `key`. */
  cast(key: K, readyTick: number): boolean {
    const prev = this.seen.get(key);
    this.seen.set(key, readyTick);
    if (prev === undefined || readyTick <= prev) return false;
    const last = this.counted.get(key);
    if (last !== undefined && Math.abs(readyTick - last) <= ROLLBACK_WINDOW) return false;
    this.counted.set(key, readyTick);
    return true;
  }

  /** Forgets the casts counted (another match): the same ready ticks are new casts again. */
  forgetCounted(): void {
    this.counted.clear();
  }

  /** Forgets every slot (a new round): the next reading is a first sight. */
  clear(): void {
    this.seen.clear();
    this.counted.clear();
  }
}
