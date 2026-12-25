import { AudioManager, type AudioContextLike } from './audio-manager';
import { addArcadeLayer } from './arcade-audio';
import type { SimEvent } from '@core/index';

/** The manager makes its master and three bus gains first; the layers' output gain is the next node. */
export const OUT = 4;
/** Synth voices' sources: oscillators and noise buffers (the sampled cues' sources hold a sound id string). */
export const synthSources = (nodes: readonly FakeNode[]): FakeNode[] =>
  nodes.filter((n) => n.kind === 'osc' || (n.kind === 'buffer' && typeof n.buffer !== 'string'));

/** A fake Web Audio node: records its outgoing connections and, for sources, when it starts and stops. */
export interface FakeNode {
  kind: string;
  outs: Set<unknown>;
  gain: FakeParam;
  frequency: FakeParam;
  type: string;
  buffer: unknown;
  started?: number;
  /** The latest scheduled stop time (Web Audio keeps the last `stop` call); 0 is "now". */
  stopped?: number;
  connect(dest: unknown): void;
  disconnect(): void;
  start(t?: number): void;
  stop(t?: number): void;
}
interface FakeParam {
  value: number;
  events: [string, number, number][];
  setValueAtTime(v: number, t: number): void;
  exponentialRampToValueAtTime(v: number, t: number): void;
}

const param = (value = 1): FakeParam => ({
  value,
  events: [],
  setValueAtTime(v, t) { this.events.push(['set', v, t]); },
  exponentialRampToValueAtTime(v, t) { this.events.push(['exp', v, t]); },
});

export function fakeCtx() {
  const nodes: FakeNode[] = [];
  const node = (kind: string): FakeNode => {
    const n: FakeNode = {
      kind, outs: new Set(), gain: param(), frequency: param(350), type: '', buffer: null,
      connect(dest) { this.outs.add(dest); },
      disconnect() { this.outs.clear(); },
      start(t = 0) { this.started = t; },
      stop(t = 0) { this.stopped = t; },
    };
    nodes.push(n);
    return n;
  };
  const ctx = {
    state: 'running',
    destination: { kind: 'destination' },
    currentTime: 0,
    sampleRate: 8000,
    resume: () => Promise.resolve(),
    createGain: () => node('gain'),
    createBufferSource: () => node('buffer'),
    createOscillator: () => node('osc'),
    createBiquadFilter: () => node('filter'),
    createBuffer: (_c: number, length: number) => ({ getChannelData: () => new Float32Array(length) }),
  };
  return { ctx: ctx as unknown as AudioContextLike & { currentTime: number }, nodes };
}

export const ev = (kind: SimEvent['kind'], extra: Record<string, number> = {}, tick = 100, seq = 0): SimEvent => ({ ...extra, tick, sourceId: 1, kind, seq });
export const SOUNDS = ['damage', 'swap', 'capture', 'evilLaugh', 'whoosh', 'victory', 'death'];

export function setup(opts: { muted?: boolean; unlock?: boolean; sudden?: boolean; life?: number; tick?: () => number; both?: boolean } = {}) {
  const { ctx, nodes } = fakeCtx();
  const started: unknown[] = [];
  const createBufferSource = ctx.createBufferSource.bind(ctx);
  // Sampled cues (the sound map) start without a time; synth voices start at a scheduled time.
  (ctx as { createBufferSource: () => unknown }).createBufferSource = () => {
    const n = createBufferSource() as unknown as FakeNode;
    const start = n.start.bind(n);
    n.start = (t?: number) => { if (t === undefined) started.push(n.buffer); start(t); };
    return n;
  };
  const audio = new AudioManager({ ctx, buffers: new Map(SOUNDS.map((s) => [s, s])), muted: opts.muted ?? false });
  if (opts.unlock ?? true) void audio.unlock();
  let hidden = false;
  const dispose = addArcadeLayer(audio, () => hidden, () => opts.sudden === true, () => opts.life ?? 1, undefined, undefined, undefined, undefined, false, false, false, false, opts.tick, undefined, undefined, () => opts.both === true);
  return { ctx, nodes, audio, started, dispose, hide: (h: boolean) => { hidden = h; } };
}

