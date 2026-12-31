// Small synthesis toolkit for the sound generator: seeded noise, oscillators, biquad filters, envelopes. Offline tool only.

export const RATE = 44100;

/** Level over the life of one voice, `u` from 0 to 1. */
export type Env = (u: number) => number;
/** A fixed value, or one that moves with `u` (0..1) over the voice. */
export type Curve = number | ((u: number) => number);

const at = (c: Curve, u: number): number => (typeof c === 'number' ? c : c(u));

/** Exponential glide from `a` to `b`. */
export const glide = (a: number, b: number): Curve => (u) => a * (b / a) ** u;
/** Short linear attack, then exponential decay (`k` = how fast). */
export const perc = (attack: number, k: number): Env => (u) => (u < attack ? u / attack : Math.exp(-k * (u - attack)));
/** Fade up over `a`, hold, fade down over the last `r`. */
export const swell = (a: number, r: number): Env => (u) => Math.min(1, u / a, (1 - u) / r);

/** mulberry32: the same seed gives the same sound on every run. */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Wave = 'sine' | 'saw' | 'square';
export interface Filter { readonly type: 'lp' | 'hp' | 'bp'; readonly f: Curve; readonly q?: number }

export interface Voice {
  /** Start and length in seconds. */
  readonly t?: number;
  readonly d?: number;
  readonly gain?: number;
  readonly env?: Env;
  readonly filter?: Filter;
}

/** RBJ cookbook biquad, coefficients refreshed every 32 samples so the cutoff can sweep. */
function filtered(x: Float64Array, filter: Filter): Float64Array {
  const y = new Float64Array(x.length);
  const q = filter.q ?? 0.8;
  let b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    if (i % 32 === 0) {
      const w = (2 * Math.PI * Math.min(at(filter.f, i / x.length), RATE * 0.45)) / RATE;
      const cos = Math.cos(w);
      const alpha = Math.sin(w) / (2 * q);
      const a0 = 1 + alpha;
      const edge = filter.type === 'lp' ? (1 - cos) / 2 : (1 + cos) / 2;
      b0 = (filter.type === 'bp' ? alpha : edge) / a0;
      b1 = (filter.type === 'bp' ? 0 : filter.type === 'lp' ? 1 - cos : -(1 + cos)) / a0;
      b2 = (filter.type === 'bp' ? -alpha : edge) / a0;
      a1 = (-2 * cos) / a0;
      a2 = (1 - alpha) / a0;
    }
    const x0 = x[i] ?? 0;
    const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
    y[i] = y0;
  }
  return y;
}

/** One sound being built: voices are added into a mono buffer. */
export class Mix {
  readonly out: Float64Array;
  readonly rand: () => number;

  constructor(readonly seconds: number, seed: number) {
    this.out = new Float64Array(Math.round(seconds * RATE));
    this.rand = rng(seed);
  }

  /** A number between `a` and `b` from the seeded stream. */
  range(a: number, b: number): number {
    return a + (b - a) * this.rand();
  }

  tone(f: Curve, v: Voice & { readonly wave?: Wave } = {}): void {
    let phase = 0;
    const wave = v.wave ?? 'sine';
    this.add(v, (u) => {
      phase = (phase + at(f, u) / RATE) % 1;
      if (wave === 'saw') return 2 * phase - 1;
      if (wave === 'square') return phase < 0.5 ? 1 : -1;
      return Math.sin(2 * Math.PI * phase);
    });
  }

  noise(v: Voice = {}): void {
    this.add(v, () => this.rand() * 2 - 1);
  }

  /** `count` tiny filtered noise clicks scattered over a span: crackle, splinters, claps. */
  grains(count: number, v: Voice & { readonly len: number; readonly lo: number; readonly hi: number; readonly q?: number }): void {
    const t = v.t ?? 0;
    const d = v.d ?? this.seconds - t;
    for (let i = 0; i < count; i++) {
      const u = this.rand();
      const level = (v.gain ?? 1) * (v.env ? v.env(u) : 1) * this.range(0.3, 1);
      this.noise({ t: t + u * d, d: v.len * this.range(0.5, 1.5), gain: level, env: perc(0.05, 6), filter: { type: 'bp', f: this.range(v.lo, v.hi), q: v.q ?? 2 } });
    }
  }

  /** Feedback echo over everything mixed so far (a cheap stone hall). */
  echo(delay: number, feedback: number, damp = 3000): void {
    const n = Math.max(1, Math.round(delay * RATE));
    const k = 1 - Math.exp((-2 * Math.PI * damp) / RATE);
    const wet = new Float64Array(this.out.length);
    let low = 0;
    for (let i = n; i < this.out.length; i++) {
      low += k * ((this.out[i - n] ?? 0) + (wet[i - n] ?? 0) - low);
      wet[i] = low * feedback;
    }
    for (let i = 0; i < this.out.length; i++) this.out[i] = (this.out[i] ?? 0) + (wet[i] ?? 0);
  }

  private add(v: Voice, source: (u: number) => number): void {
    const t = v.t ?? 0;
    const start = Math.round(t * RATE);
    const n = Math.max(1, Math.round((v.d ?? this.seconds - t) * RATE));
    let x: Float64Array = new Float64Array(n);
    for (let i = 0; i < n; i++) x[i] = source(i / n);
    if (v.filter) x = filtered(x, v.filter);
    const gain = v.gain ?? 1;
    for (let i = 0; i < n && start + i < this.out.length; i++) {
      this.out[start + i] = (this.out[start + i] ?? 0) + (x[i] ?? 0) * gain * (v.env ? v.env(i / n) : 1);
    }
  }
}

/** Loudness of the audible part: RMS over the 20 ms windows within 20 dB of the loudest one. */
export function loudness(x: Float64Array): number {
  const size = Math.round(RATE * 0.02);
  const power: number[] = [];
  for (let i = 0; i < x.length; i += size) {
    const w = x.subarray(i, i + size);
    power.push(w.reduce((s, v) => s + v * v, 0) / w.length);
  }
  const floor = Math.max(...power) / 100;
  const loud = power.filter((p) => p >= floor);
  return Math.sqrt(loud.reduce((s, p) => s + p, 0) / loud.length);
}

const db = (v: number): number => 10 ** (v / 20);
/** Common level of every sound, and the highest sample allowed (headroom for the lossy encoders). */
export const LOUDNESS_DB = -19;
export const CEILING_DB = -3;

/** DC removal, short end fades, one loudness for all, soft knee under the ceiling (never clips). */
export function master(mix: Mix, trimDb = 0): Float32Array {
  const x = filtered(mix.out, { type: 'hp', f: 30 });
  const fade = Math.min(Math.round(RATE * 0.004), Math.floor(x.length / 8));
  for (let i = 0; i < fade; i++) {
    x[i] = ((x[i] ?? 0) * i) / fade;
    x[x.length - 1 - i] = ((x[x.length - 1 - i] ?? 0) * i) / fade;
  }
  const ceiling = db(CEILING_DB);
  const knee = ceiling * 0.6;
  const shape = (v: number): number => {
    const a = Math.abs(v);
    return a <= knee ? v : Math.sign(v) * (knee + (ceiling - knee) * Math.tanh((a - knee) / (ceiling - knee)));
  };
  // Two passes: the knee takes a little off the loudness of spiky sounds, the second pass puts it back.
  let gain = db(LOUDNESS_DB + trimDb) / (loudness(x) || 1);
  gain *= db(LOUDNESS_DB + trimDb) / (loudness(x.map((v) => shape(v * gain))) || 1);
  return Float32Array.from(x, (v) => shape(v * gain));
}
