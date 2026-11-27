/** A `TickBuf` compacts once this many leading entries are dead. */
const TRIM_BATCH = 32;

/** Per-tick array that can forget its past: absolute tick indices, `dropBelow` frees the prefix. */
export class TickBuf<T> {
  private items: (T | undefined)[] = [];
  private base = 0;
  get length(): number {
    return this.base + this.items.length;
  }
  get first(): number {
    return this.base;
  }
  get(tick: number): T | undefined {
    return this.items[tick - this.base];
  }
  set(tick: number, v: T): void {
    if (tick >= this.base) this.items[tick - this.base] = v;
  }
  push(v: T): void {
    this.items.push(v);
  }
  slice(from: number, to: number): T[] {
    return this.items.slice(Math.max(from, this.base) - this.base, to - this.base) as T[];
  }
  dropBelow(tick: number): void {
    const n = Math.min(tick - this.base, this.items.length);
    if (n < TRIM_BATCH) return;
    this.items.splice(0, n);
    this.base += n;
  }
}
