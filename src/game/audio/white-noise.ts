/** Oscillator types by layer wave 0..3; wave 4 is band-passed white noise. */
export const WAVES = ['sine', 'triangle', 'square', 'sawtooth'] as const;
/** The layer wave index that means noise. */
export const NOISE = 4;

/** The least a context must offer to make the shared noise buffer (both synth contexts satisfy it structurally). */
export interface NoiseContext {
  readonly sampleRate: number;
  createBuffer(channels: number, length: number, sampleRate: number): { getChannelData(channel: number): Float32Array };
}

/** The largest float32 strictly below 1. */
const MAX_BELOW_ONE = 1 - 2 ** -24;

/**
 * Half a second of white noise, made once per battle and shared by every noise voice. View-only and never observed by a
 * test or the sim, so `Math.random` is fine here (the hit pitch, which a test pins, uses a fixed cycle).
 */
export function whiteNoise(ctx: NoiseContext): unknown {
  const buf = ctx.createBuffer(1, ctx.sampleRate >> 1, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) {
    // A double just below 1 rounds up to exactly 1.0 in a Float32Array, so cap at the largest float32 below 1.
    const v = Math.fround(Math.random() * 2 - 1);
    d[i] = v < MAX_BELOW_ONE ? v : MAX_BELOW_ONE;
  }
  return buf;
}
