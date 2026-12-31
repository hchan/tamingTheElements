import { afterEach, describe, expect, it, vi } from 'vitest';
import { VOLUME_KEY } from '../platform/volume-setting';
import { settle } from './audio-testkit';
import { MAX_SAMPLE_VOICES, createSampler, fetchAsset, type SampleContext } from './sample-sfx';
import { SFX_MUTE_KEY, createSfx } from './sfx';

function fakeCtx(opts: { startThrows?: () => boolean } = {}) {
  const started: { buffer: unknown; gain: number }[] = [];
  const disconnects = { n: 0 };
  const live: { onended: (() => void) | null }[] = [];
  const ctx: SampleContext & { resume(): Promise<void> } = {
    destination: { kind: 'dest' },
    createGain: () => ({ gain: { value: 1 }, connect() {}, disconnect() { disconnects.n++; } }),
    createBufferSource() {
      let gainNode: { gain: { value: number } } | undefined;
      const src = {
        buffer: null as unknown,
        onended: null as (() => void) | null,
        connect(d: unknown) { gainNode = d as { gain: { value: number } }; },
        disconnect() { disconnects.n++; },
        start() {
          if (opts.startThrows?.()) throw new Error('InvalidStateError'); started.push({ buffer: src.buffer, gain: gainNode?.gain.value ?? -1 }); live.push(src); },
      };
      return src;
    },
    decodeAudioData: (data) => Promise.resolve({ duration: data.byteLength }),
    resume: () => Promise.resolve(),
  };
  return { ctx, started, live, disconnects };
}

const bytes = (n: number): Promise<ArrayBuffer> => Promise.resolve(new ArrayBuffer(n));
const ENTRIES = [{ id: 'sfx_water_hit', url: 'audio/sfx_water_hit.ogg' }];

describe('sampler', () => {
  it('plays a decoded sample through a gain, and reports no sample for other cues', async () => {
    const { ctx, started } = fakeCtx();
    const s = createSampler(ctx, () => bytes(7), ENTRIES);
    expect(s.play('hit', 'water', 1)).toBe(false); // still decoding: the synth covers it
    await s.settled;
    expect(s.loaded()).toBe(1);
    expect(s.play('hit', 'water', 0.4)).toBe(true);
    expect(started).toEqual([{ buffer: { duration: 7 }, gain: 0.4 }]);
    expect(s.play('hit', 'fire', 1)).toBe(false);
    expect(s.play('hit', 'water', 0)).toBe(false);
  });

  it('survives a failed fetch or decode, leaving that cue to the synth', async () => {
    const { ctx } = fakeCtx();
    const s = createSampler(ctx, () => Promise.reject(new Error('404')), ENTRIES);
    await s.settled;
    expect(s.loaded()).toBe(0);
    expect(s.play('hit', 'water', 1)).toBe(false);
  });

  it('decodes the AAC twin when the browser cannot decode Ogg (Safari before 18.4)', async () => {
    const { ctx, started } = fakeCtx();
    const asked: string[] = [];
    const aacOnly: SampleContext = { ...ctx, decodeAudioData: (d) => (d.byteLength === 2 ? Promise.resolve({ duration: 2 }) : Promise.reject(new Error('EncodingError'))) };
    const s = createSampler(aacOnly, (url) => { asked.push(url); return bytes(url.endsWith('.m4a') ? 2 : 1); }, ENTRIES);
    await s.settled;
    expect(asked).toEqual(['audio/sfx_water_hit.ogg', 'audio/sfx_water_hit.m4a']);
    expect(s.play('hit', 'water', 1)).toBe(true);
    expect(started).toHaveLength(1);
  });

  it('asks once more for a sample whose request failed, the next time its cue is wanted', async () => {
    const { ctx, started } = fakeCtx();
    const fetchBytes = vi.fn<(url: string) => Promise<ArrayBuffer>>().mockRejectedValueOnce(new Error('dropped')).mockImplementation(() => bytes(3));
    const s = createSampler(ctx, fetchBytes, ENTRIES);
    await s.settled;
    expect(fetchBytes).toHaveBeenCalledTimes(1);
    expect(s.play('hit', 'water', 1)).toBe(false); // the synth covers this one
    await settle();
    expect(s.play('hit', 'water', 1)).toBe(true);
    expect(started).toHaveLength(1);
    expect(fetchBytes).toHaveBeenCalledTimes(2);
  });

  it('gives up on a sample that fails twice', async () => {
    const { ctx } = fakeCtx();
    const fetchBytes = vi.fn<(url: string) => Promise<ArrayBuffer>>().mockRejectedValue(new Error('404'));
    const s = createSampler(ctx, fetchBytes, ENTRIES);
    await s.settled;
    for (let i = 0; i < 3; i++) {
      s.play('hit', 'water', 1);
      await settle();
    }
    expect(fetchBytes).toHaveBeenCalledTimes(2);
  });

  it('limits simultaneous samples and recovers as they end', async () => {
    const { ctx, live } = fakeCtx();
    const s = createSampler(ctx, () => bytes(1), ENTRIES);
    await s.settled;
    for (let i = 0; i < MAX_SAMPLE_VOICES; i++) expect(s.play('hit', 'water', 1)).toBe(true);
    expect(s.play('hit', 'water', 1)).toBe(false);
    live[0]?.onended?.();
    expect(s.play('hit', 'water', 1)).toBe(true);
  });

  it('returns false without throwing when start throws, and releases the nodes', async () => {
    const { ctx, started, disconnects } = fakeCtx({ startThrows: () => true });
    const s = createSampler(ctx, () => bytes(1), ENTRIES);
    await s.settled;
    expect(() => s.play('hit', 'water', 1)).not.toThrow();
    expect(s.play('hit', 'water', 1)).toBe(false);
    expect(started).toEqual([]);
    expect(disconnects.n).toBe(4); // source and gain, twice
  });

  it('gives the voice back when start throws, so later samples still play', async () => {
    let fail = true;
    const { ctx, started } = fakeCtx({ startThrows: () => fail });
    const s = createSampler(ctx, () => bytes(1), ENTRIES);
    await s.settled;
    for (let i = 0; i < MAX_SAMPLE_VOICES * 2; i++) expect(s.play('hit', 'water', 1)).toBe(false);
    fail = false;
    expect(s.play('hit', 'water', 1)).toBe(true);
    expect(started).toHaveLength(1);
  });
});

describe('playSfx with samples', () => {
  function setup(store: Record<string, string> = {}, samplesFail = 0, startThrows?: () => boolean) {
    const { ctx, started } = fakeCtx({ startThrows });
    const listeners = new Map<string, () => void>();
    const synthPlays: string[] = [];
    const sampleLoads = { n: 0 };
    const sfx = createSfx({
      makeContext: () => ctx as never,
      loadSynth: () => Promise.resolve({ createSynth: () => ({ active: () => 0, dispose: () => undefined, play: (k, e) => { synthPlays.push(`${k}:${e}`); return true; } }) }),
      loadSamples: (c) => ++sampleLoads.n <= samplesFail ? Promise.reject(new Error('x')) : Promise.resolve(createSampler(c as unknown as SampleContext, () => bytes(1), ENTRIES)),
      storage: { getItem: (k) => store[k] ?? null },
      target: { addEventListener: (t, l) => { listeners.set(t, l); }, removeEventListener: (t) => { listeners.delete(t); } },
    });
    return { sfx, listeners, synthPlays, started, sampleLoads };
  }

  it('is silent before the first gesture, then plays the sample and falls back to the synth for the rest', async () => {
    const t = setup();
    t.sfx.play('hit', 'water');
    expect(t.started).toEqual([]);
    expect(t.synthPlays).toEqual([]);
    t.listeners.get('pointerdown')?.();
    await settle();
    t.sfx.play('hit', 'water');
    t.sfx.play('cast', 'water');
    expect(t.started).toHaveLength(1);
    expect(t.synthPlays).toEqual(['cast:water']);
  });

  it('scales the sample by the sfx volume and honours mute', async () => {
    const t = setup({ [VOLUME_KEY]: JSON.stringify({ music: 1, sfx: 0.25 }) });
    t.listeners.get('keydown')?.();
    await settle();
    t.sfx.play('hit', 'water');
    expect(t.started[0]?.gain).toBe(0.25);
    const m = setup({ [SFX_MUTE_KEY]: '1' });
    m.listeners.get('keydown')?.();
    await settle();
    m.sfx.play('hit', 'water');
    expect(m.started).toEqual([]);
    expect(m.synthPlays).toEqual([]);
  });

  it('uses the synth when the samples chunk fails to load', async () => {
    const t = setup({}, 99);
    t.listeners.get('keydown')?.();
    await settle();
    t.sfx.play('hit', 'water');
    expect(t.started).toEqual([]);
    expect(t.synthPlays).toEqual(['hit:water']);
  });

  it('asks for the samples chunk once more at the next cue, and the cue after that has its sample', async () => {
    const t = setup({}, 1);
    t.listeners.get('keydown')?.();
    await settle();
    t.sfx.play('hit', 'water'); // the synth covers this one
    await settle();
    t.sfx.play('hit', 'water');
    expect(t.synthPlays).toEqual(['hit:water']);
    expect(t.started).toHaveLength(1);
    expect(t.sampleLoads.n).toBe(2);
  });

  it('gives up on a samples chunk that fails twice', async () => {
    const t = setup({}, 99);
    t.listeners.get('keydown')?.();
    for (let i = 0; i < 4; i++) {
      await settle();
      t.sfx.play('hit', 'water');
    }
    expect(t.sampleLoads.n).toBe(2);
  });

  it('falls back to the synth when the sampler start throws', async () => {
    const t = setup({}, 0, () => true);
    t.listeners.get('keydown')?.();
    await settle();
    expect(() => { t.sfx.play('hit', 'water'); }).not.toThrow();
    expect(t.started).toEqual([]);
    expect(t.synthPlays).toEqual(['hit:water']);
  });
});

describe('fetchAsset', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('requests the base-aware asset URL and resolves to the body', async () => {
    const body = new ArrayBuffer(7);
    const fetchMock = vi.fn(() => Promise.resolve({ ok: true, status: 200, arrayBuffer: () => Promise.resolve(body) }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(fetchAsset('audio/x.ogg')).resolves.toBe(body);
    expect(fetchMock).toHaveBeenCalledWith(`${import.meta.env.BASE_URL}assets/audio/x.ogg`);
  });

  it('rejects with status and url on a non-ok response', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve({ ok: false, status: 404, arrayBuffer: () => bytes(0) }));
    await expect(fetchAsset('audio/missing.ogg')).rejects.toThrow('404 audio/missing.ogg');
  });
});
