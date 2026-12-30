import type { Element } from '@core/index';
import manifest from '../assets/manifest.generated.json';
import type { SfxKind } from './element-sfx';

/**
 * Sampled elemental cues (AI-generated, tools/audio-gen; see tools/audio-gen/LICENSE.txt). A lazy chunk beside
 * `element-sfx`: `sfx.ts` loads it on the first gesture, then it fetches and decodes each `sfxSamples` file once.
 * `play` returns false for a cue with no sample (or one still decoding, or failed), and the caller falls back to the
 * synth voice, so the game is never silent where a sample is missing.
 */
interface BufferLike { readonly duration?: number }
interface GainLike { gain: { value: number }; connect(d: unknown): void; disconnect(): void }
interface SourceLike {
  buffer: unknown;
  onended: (() => void) | null;
  connect(d: unknown): void;
  disconnect(): void;
  start(t?: number): void;
}
export interface SampleContext {
  readonly destination: unknown;
  createGain(): GainLike;
  createBufferSource(): SourceLike;
  decodeAudioData(data: ArrayBuffer): Promise<BufferLike>;
}

export interface Sampler {
  /** Plays the cue's sample at `gain` (0..1); false when there is none to play (the caller falls back to the synth). */
  play(kind: SfxKind, element: Element, gain: number): boolean;
  /** Resolves when every sample has been fetched and decoded, or failed (tests, warm-up). */
  readonly settled: Promise<void>;
  /** Number of decoded samples. */
  loaded(): number;
}

/** Samples sounding at once; a further cue is dropped so a mashed button cannot pile up nodes. */
export const MAX_SAMPLE_VOICES = 8;

export const sampleId = (kind: SfxKind, element: Element): string => `sfx_${element}_${kind}`;

export function createSampler(
  ctx: SampleContext,
  fetchBytes: (url: string) => Promise<ArrayBuffer>,
  entries: readonly { id: string; url: string }[] = manifest.sfxSamples,
  dest: unknown = ctx.destination,
): Sampler {
  const buffers = new Map<string, BufferLike>();
  let playing = 0;
  /** Samples whose first request failed: each is asked for once more, the next time its cue is wanted. */
  const dropped = new Map<string, string>();
  const load = async (id: string, url: string): Promise<boolean> => {
    try {
      const data = await fetchBytes(url);
      // Safari before 18.4 cannot decode Ogg Vorbis: take the AAC twin then.
      const buf = await ctx.decodeAudioData(data).catch(async () => ctx.decodeAudioData(await fetchBytes(url.replace(/\.ogg$/, '.m4a'))));
      buffers.set(id, buf);
      return true;
    } catch { return false; /* no sample: the synth covers it */ }
  };
  const settled = Promise.all(entries.map(async (e) => {
    if (!(await load(e.id, e.url))) dropped.set(e.id, e.url);
  })).then(() => undefined);
  return {
    settled,
    loaded: () => buffers.size,
    play(kind, element, gain) {
      const id = sampleId(kind, element);
      const again = dropped.get(id);
      if (again !== undefined) {
        dropped.delete(id);
        void load(id, again);
      }
      const buf = buffers.get(id);
      if (!buf || !(gain > 0) || playing >= MAX_SAMPLE_VOICES) return false;
      const g = ctx.createGain();
      g.gain.value = Math.min(1, gain);
      g.connect(dest);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      playing++;
      try {
        src.connect(g);
        src.onended = () => { playing--; src.disconnect(); g.disconnect(); };
        src.start();
      } catch {
        // start() can throw (e.g. InvalidStateError): give the voice back and let the caller play the synth.
        playing--;
        src.onended = null;
        try { src.disconnect(); } catch { /* never connected */ }
        try { g.disconnect(); } catch { /* never connected */ }
        return false;
      }
      return true;
    },
  };
}

/** Fetches a file under `public/assets/` (Vite base aware). */
export function fetchAsset(url: string): Promise<ArrayBuffer> {
  return fetch(`${import.meta.env.BASE_URL}assets/${url}`).then((r) => {
    if (!r.ok) throw new Error(`${String(r.status)} ${url}`);
    return r.arrayBuffer();
  });
}
