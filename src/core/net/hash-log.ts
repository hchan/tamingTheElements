import { MAX_HASHES_PER_PACKET, type HashEntry } from './packet';

/** Checkpoint hashes kept for `hashAt` and late comparison (the wire carries only the last MAX_HASHES_PER_PACKET). */
const HASH_HISTORY = 64;
/** Most checkpoints `checkpoints()` keeps (the first ones; tests and the browser proof read the whole run). */
const CHECKPOINT_LOG_CAP = 4096;

/** Local and remote checkpoint hash bookkeeping of a lockstep session. */
export class HashLog {
  readonly local = new Map<number, number>();
  readonly remote = new Map<number, number>();
  private readonly ticks: number[] = [];
  /** Flat (tick, hash) pairs of every confirmed local checkpoint, kept past `HASH_HISTORY` up to the cap; read-only evidence for `checkpoints()`. */
  private readonly log: number[] = [];
  /** Hash ticks below this were dropped; late remote hashes for them are ignored. */
  floor = 0;

  /** Records a local checkpoint; false when that tick already has one. */
  add(tick: number, h: number): boolean {
    if (this.local.has(tick)) return false;
    this.local.set(tick, h);
    this.ticks.push(tick);
    if (this.log.length < CHECKPOINT_LOG_CAP * 2) this.log.push(tick, h);
    return true;
  }

  /** Drops the oldest local hash once more than HASH_HISTORY are held. */
  trim(): void {
    if (this.ticks.length > HASH_HISTORY) this.dropOld();
  }

  private dropOld(): void {
    const old = this.ticks.shift() as number;
    this.local.delete(old);
    this.floor = old + 1;
    for (const k of this.remote.keys()) if (k < this.floor) this.remote.delete(k);
  }

  /** Every held local hash in order. */
  all(): HashEntry[] {
    return this.ticks.map((tick) => ({ tick, hash: this.local.get(tick) as number }));
  }

  /** The newest hashes that fit in one packet. */
  recent(): HashEntry[] {
    return this.ticks
      .slice(-MAX_HASHES_PER_PACKET)
      .map((tick) => ({ tick, hash: this.local.get(tick) as number }));
  }

  checkpoints(): readonly (readonly [tick: number, hash: number])[] {
    const out: [number, number][] = [];
    for (let i = 0; i < this.log.length; i += 2) out.push([this.log[i] as number, this.log[i + 1] as number]);
    return out;
  }
}
