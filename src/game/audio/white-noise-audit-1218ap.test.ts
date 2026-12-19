import { afterEach, describe, expect, it, vi } from 'vitest';
import { NOISE, WAVES, whiteNoise, type NoiseContext } from './white-noise';

const make = (rate: number) => {
  const calls: number[][] = [];
  const state = { data: new Float32Array(0) };
  const ctx: NoiseContext = {
    sampleRate: rate,
    createBuffer(c, len, sr) { calls.push([c, len, sr]); state.data = new Float32Array(len); return { getChannelData: (ch: number) => (ch === 0 ? state.data : new Float32Array(0)) }; },
  };
  return { ctx, calls, state };
};

afterEach(() => vi.restoreAllMocks());

describe('white noise audit', () => {
  it('constants and a half-second mono buffer at the context rate', () => {
    expect([...WAVES]).toEqual(['sine', 'triangle', 'square', 'sawtooth']);
    expect(NOISE).toBe(4);
    const m = make(44101);
    whiteNoise(m.ctx);
    expect(m.calls).toEqual([[1, 22050, 44101]]);
  });
  it('maps random 0, 0.5 to -1, 0 and caps a near-one draw below 1', () => {
    const seq = [0, 0.5, 1 - 2 ** -53, 0.75];
    let i = 0;
    vi.spyOn(Math, 'random').mockImplementation(() => seq[i++ % seq.length] ?? 0);
    const m = make(8);
    const buf = whiteNoise(m.ctx);
    expect(buf).toBeDefined();
    expect([...m.state.data]).toEqual([-1, 0, 1 - 2 ** -24, 0.5]);
  });
});
