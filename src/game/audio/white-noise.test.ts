import { describe, expect, it, vi } from 'vitest';
import { type NoiseContext, whiteNoise } from './white-noise';

function fakeCtx(sampleRate: number) {
  const calls: { channels: number; length: number; sampleRate: number }[] = [];
  const data = new Map<number, Float32Array>();
  const ctx: NoiseContext = {
    sampleRate,
    createBuffer(channels, length, rate) {
      calls.push({ channels, length, sampleRate: rate });
      return {
        getChannelData(channel: number) {
          let d = data.get(channel);
          if (!d) data.set(channel, (d = new Float32Array(length)));
          return d;
        },
      };
    },
  };
  return { ctx, calls, data };
}

describe('whiteNoise', () => {
  it('makes one mono half-second buffer at the context rate', () => {
    const { ctx, calls } = fakeCtx(48000);
    whiteNoise(ctx);
    expect(calls).toEqual([{ channels: 1, length: 24000, sampleRate: 48000 }]);
  });

  it('fills every sample in [-1, 1) with varying values', () => {
    const { ctx, data } = fakeCtx(48000);
    whiteNoise(ctx);
    const d = data.get(0);
    if (!d) throw new Error('channel 0 not requested');
    expect(d.length).toBe(48000 >> 1);
    for (const v of d) {
      expect(v).toBeGreaterThanOrEqual(-1);
      expect(v).toBeLessThan(1);
    }
    expect(new Set(d).size).toBeGreaterThanOrEqual(2);
  });

  it('keeps the worst-case draw (just under 1) strictly below 1 after the float32 store', () => {
    const spy = vi.spyOn(Math, 'random').mockReturnValue(1 - 2 ** -53);
    try {
      const { ctx, data } = fakeCtx(48000);
      whiteNoise(ctx);
      const d = data.get(0);
      if (!d) throw new Error('channel 0 not requested');
      expect(d.length).toBeGreaterThan(0);
      for (const v of d) expect(v).toBeLessThan(1);
    } finally {
      spy.mockRestore();
    }
  });
});
