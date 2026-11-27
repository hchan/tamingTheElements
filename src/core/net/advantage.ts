/** Samples (one per update) that `frameAdvantage` averages. */
const ADV_WINDOW = 16;

/** Sliding mean of the frame-advantage samples; read-only pacing input, never affects stepping. */
export class AdvantageMeter {
  private readonly advRing = new Int32Array(ADV_WINDOW);
  private advN = 0;
  private advSum = 0;

  value(): number {
    return this.advN === 0 ? 0 : Math.round(this.advSum / this.advN);
  }

  sample(updates: number, v: number): void {
    const i = updates % ADV_WINDOW;
    if (this.advN === ADV_WINDOW) this.advSum -= this.advRing[i] as number;
    else this.advN++;
    this.advRing[i] = v;
    this.advSum += v;
  }
}
