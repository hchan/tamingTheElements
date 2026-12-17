import { describe, expect, it } from 'vitest';
import { MAX_SFX_VOICES, SFX_KINDS, VOICES, createSynth, type SfxContext } from './element-sfx';

/** Fake context: records every node and its automation; time is settable. */
function fakeCtx() {
  const state = { time: 0, oscTypes: [] as string[], filterTypes: [] as string[], sources: [] as { onended?: (() => void) | null; disconnected: number }[], buffers: 0, starts: [] as number[] };
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = () => ({ connect() {}, disconnect() { this.d++; }, d: 0 });
  const ctx = {
    get currentTime() { return state.time; },
    sampleRate: 8,
    destination: {},
    createGain: () => ({ ...node(), gain: param() }),
    createBiquadFilter: () => { const f = { ...node(), type: '', frequency: param() }; state.filterTypes.push('f'); return f; },
    createOscillator: () => {
      const o = { ...node(), type: '', frequency: param(), onended: null as (() => void) | null, start(t?: number) { state.starts.push(t ?? 0); }, stop() {} };
      state.oscTypes.push('o');
      state.sources.push({ get onended() { return o.onended; }, disconnected: 0 });
      return o;
    },
    createBufferSource: () => ({ ...node(), buffer: null as unknown, onended: null as (() => void) | null, start(t?: number) { state.starts.push(t ?? 0); }, stop() {} }),
    createBuffer: (_c: number, len: number) => { state.buffers++; return { getChannelData: () => new Float32Array(len) }; },
  };
  return { ctx: ctx as unknown as SfxContext, state };
}

describe('element-sfx VOICES', () => {
  it('defines every kind for every element with well-formed layers', () => {
    for (const [el, voice] of Object.entries(VOICES)) {
      for (const kind of SFX_KINDS) {
        const layers = voice[kind];
        expect(layers.length, `${el}/${kind}`).toBeGreaterThan(0);
        for (const [wave, f0, f1, ms, gain] of layers) {
          expect(wave).toBeGreaterThanOrEqual(0);
          expect(wave).toBeLessThanOrEqual(4);
          expect(f0).toBeGreaterThan(0);
          expect(f1).toBeGreaterThan(0);
          expect(ms).toBeGreaterThan(0);
          expect(gain).toBeGreaterThan(0);
          expect(gain).toBeLessThanOrEqual(1);
        }
      }
    }
  });
});

describe('createSynth', () => {
  it('plays a cue and counts its layers as active until they end', () => {
    const { ctx, state } = fakeCtx();
    const s = createSynth(ctx);
    expect(s.play('confirm', 'water', 1)).toBe(true);
    expect(s.active()).toBe(VOICES.water.confirm.length);
    expect(state.starts).toHaveLength(2);
    state.time = 10;
    expect(s.active()).toBe(0);
  });

  it('builds the noise buffer once and reuses it', () => {
    const { ctx, state } = fakeCtx();
    const s = createSynth(ctx);
    s.play('hit', 'fire', 1);
    s.play('hit', 'fire', 1);
    expect(state.buffers).toBe(1);
  });

  it('drops zero or negative gain, NaN gain and unknown element or kind', () => {
    const { ctx } = fakeCtx();
    const s = createSynth(ctx);
    expect(s.play('click', 'air', 0)).toBe(false);
    expect(s.play('click', 'air', -1)).toBe(false);
    expect(s.play('click', 'air', Number.NaN)).toBe(false);
    expect(s.play('click', 'nope' as never, 1)).toBe(false);
    expect(s.play('nope' as never, 'air', 1)).toBe(false);
    expect(s.active()).toBe(0);
  });

  it('drops a cue that would exceed the voice limit, and recovers once voices end', () => {
    const { ctx, state } = fakeCtx();
    const s = createSynth(ctx);
    let played = 0;
    while (s.play('cleanse', 'water', 1)) played++;
    expect(played).toBe(Math.floor(MAX_SFX_VOICES / VOICES.water.cleanse.length));
    expect(s.active()).toBeLessThanOrEqual(MAX_SFX_VOICES);
    state.time = 10;
    expect(s.play('click', 'water', 1)).toBe(true);
  });

  it('dispose disconnects the output and every live voice and silences the synth', () => {
    const { ctx, state } = fakeCtx();
    const all: { d: number }[] = [];
    const fns = ctx as unknown as Record<string, () => { d: number }>;
    const wrap = (k: string): void => {
      const orig = fns[k]?.bind(ctx);
      fns[k] = () => { const n = orig?.() ?? { d: 0 }; all.push(n); return n; };
    };
    wrap('createGain'); wrap('createOscillator'); wrap('createBufferSource'); wrap('createBiquadFilter');
    const s = createSynth(ctx, {});
    expect(s.play('hit', 'fire', 1)).toBe(true);
    expect(s.active()).toBe(VOICES.fire.hit.length);
    expect(all.some((n) => n.d === 0)).toBe(true);
    s.dispose();
    expect(all.length).toBeGreaterThan(1);
    for (const n of all) expect(n.d).toBeGreaterThanOrEqual(1);
    expect(s.active()).toBe(0);
    expect(s.play('hit', 'fire', 1)).toBe(false);
    expect(state.starts.length).toBeGreaterThan(0);
  });
});
