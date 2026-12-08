/** Oscillator types by layer wave 0..3; wave 4 is band-passed white noise. */
export const WAVES = ['sine', 'triangle', 'square', 'sawtooth'] as const;
/** The layer wave index that means noise. */
export const NOISE = 4;

/** The least a context must offer to make the shared noise buffer (both synth contexts satisfy it structurally). */
export interface NoiseContext {
  readonly sampleRate: number;
  createBuffer(channels: number, length: number, sampleRate: number): { getChannelData(channel: number): Float32Array };
}

/**
 * Half a second of white noise, made once per battle and shared by every noise voice. View-only and never observed by a
 * test or the sim, so `Math.random` is fine here (the hit pitch, which a test pins, uses a fixed cycle).
 */
export function whiteNoise(ctx: NoiseContext): unknown {
  const buf = ctx.createBuffer(1, ctx.sampleRate >> 1, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}
