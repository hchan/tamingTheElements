/**
 * A peak limiter between a context's master output and its destination, so a pile-up of loud sounds is held under full
 * scale instead of clipping. Below the threshold the signal passes at unity gain. One per output path: the battle's
 * AudioManager (samples, synth cues, voices, music) and the page-long context in `sfx.ts`. The two contexts are mixed by
 * the device, so their sum is not limited.
 */
export const LIMITER = { threshold: -3, knee: 0, ratio: 20, attack: 0.002, release: 0.1 } as const;

/**
 * The browser's compressor adds make-up gain of `(1 / its gain at full scale) ^ 0.6` (Web Audio specification), which
 * would lift quiet sound; this gain after it takes that off again.
 */
export const LIMITER_TRIM = 10 ** ((0.6 * LIMITER.threshold * (1 - 1 / LIMITER.ratio)) / 20);

interface ParamLike {
  value: number;
}
interface NodeLike {
  connect(dest: unknown): unknown;
  disconnect?(): void;
}
interface CompressorLike extends NodeLike {
  readonly threshold: ParamLike;
  readonly knee: ParamLike;
  readonly ratio: ParamLike;
  readonly attack: ParamLike;
  readonly release: ParamLike;
}
export interface LimiterContext {
  readonly destination: unknown;
  createGain(): { readonly gain: ParamLike; connect(dest: unknown): unknown; disconnect?(): void };
  /** Absent in minimal contexts and fakes: the output then goes straight to the destination. */
  createDynamicsCompressor?(): CompressorLike;
}

export interface Limiter {
  /** What the master output connects to. */
  readonly input: unknown;
  disconnect(): void;
}

export function limiterFor(ctx: LimiterContext): Limiter {
  const direct: Limiter = { input: ctx.destination, disconnect: () => undefined };
  if (!ctx.createDynamicsCompressor) return direct;
  try {
    const squash = ctx.createDynamicsCompressor();
    for (const key of ['threshold', 'knee', 'ratio', 'attack', 'release'] as const) squash[key].value = LIMITER[key];
    const trim = ctx.createGain();
    trim.gain.value = LIMITER_TRIM;
    squash.connect(trim);
    trim.connect(ctx.destination);
    return {
      input: squash,
      disconnect: () => {
        squash.disconnect?.();
        trim.disconnect?.();
      },
    };
  } catch {
    return direct; // a browser that refuses the node still plays, unlimited
  }
}
