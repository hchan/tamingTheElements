import type { Element } from '@core/index';
import { safeLocalStorage } from '../platform/storage/local-save-store';
import { readVolumes } from '../platform/volume-setting';
import { SFX_MUTE_KEY } from './mute-key';
import type { SfxContext, SfxKind, Synth } from './element-sfx';
import type { SampleContext, Sampler } from './sample-sfx';

/**
 * `playSfx(kind, element)`: the one call UI clicks, sim-event views and future abilities (a Cleanse, see
 * ideas/done/elemental-cleanse.md) use for the elemental sound vocabulary. This file is tiny and eager; the
 * synth is the lazy `element-sfx` chunk, fetched on the first gesture. Nothing is created before a user gesture
 * (autoplay policy): until then `playSfx` is a silent no-op, and the first pointer, key or touch creates and resumes
 * the AudioContext and loads the synth (that gesture's own cue is skipped). Honours the saved mute flag and the
 * Settings sound-effect volume. A cue with a generated sample (`sample-sfx.ts`, a second lazy chunk, tools/audio-gen) plays
 * that; every other cue, and any cue whose sample failed to load, falls back to the synth voice.
 */
export type { SfxKind } from './element-sfx';

/** The one mute key literal lives in `mute-key.ts` (tiny, DOM-free), shared with `arena-audio.ts`. */
export { SFX_MUTE_KEY };

type Ctx = SfxContext & { resume?(): Promise<void> | void };
type Target = {
  addEventListener(t: string, l: () => void, o?: { capture?: boolean }): void;
  removeEventListener(t: string, l: () => void, o?: { capture?: boolean }): void;
};

export interface SfxDeps {
  /** Creates the AudioContext (undefined where Web Audio is missing). */
  readonly makeContext: () => Ctx | undefined;
  readonly loadSynth: () => Promise<{ createSynth(ctx: SfxContext): Synth }>;
  /** Optional: loads the sampled cues for the context (absent: synth only). */
  readonly loadSamples?: (ctx: Ctx) => Promise<Sampler>;
  readonly storage: Pick<Storage, 'getItem'> | undefined;
  readonly target: Target | undefined;
}

export interface Sfx {
  play(kind: SfxKind, element: Element): void;
  /** Removes the gesture listeners (test teardown). */
  dispose(): void;
  /** True once the synth is loaded. */
  readonly ready: boolean;
}

const MAX_CONTEXT_FAILURES = 3;
const GESTURES =['pointerdown', 'keydown', 'touchstart'];

export function createSfx(deps: SfxDeps): Sfx {
  let synth: Synth | undefined;
  let sampler: Sampler | undefined;
  let loading = false;
  let disposed = false;
  const detach = (): void => { for (const g of GESTURES) deps.target?.removeEventListener(g, unlock, { capture: true }); };
  const attach = (): void => { if (!disposed) for (const g of GESTURES) deps.target?.addEventListener(g, unlock, { capture: true }); };
  let ctx: Ctx | undefined;
  let contextFailures = 0;
  /** Asks the one context to run. `gesture` listeners are detached while it is pending and re-armed if the resume is refused. */
  const resume = (gesture: boolean): void => {
    if (!ctx) return;
    if (gesture) detach();
    const refused = (): void => { if (gesture) attach(); };
    try {
      void Promise.resolve(ctx.resume?.()).catch(refused);
    } catch { refused(); /* a throwing resume must not stop the synth load */ }
  };
  function unlock(): void {
    if (disposed) return;
    if (loading) { resume(true); return; }
    try { ctx ??= deps.makeContext(); } catch { /* a refused AudioContext must not escape the gesture listener */ }
    if (!ctx) {
      // Bound the retries: a browser without a usable AudioContext would otherwise rebuild one on every gesture forever.
      if (++contextFailures >= MAX_CONTEXT_FAILURES) detach();
      return;
    }
    loading = true;
    const c = ctx;
    resume(true);
    deps.loadSynth().then((m) => { if (!disposed) synth = m.createSynth(c); }).catch(() => {
      // Offline or a stale deploy hash: allow the next gesture (not a loop) to retry the chunk import.
      loading = false;
      attach();
    });
    deps.loadSamples?.(c).then((s) => { if (!disposed) sampler = s; }).catch(() => undefined);
  }
  attach();
  return {
    get ready() { return synth !== undefined; },
    play(kind, element) {
      // Safari can suspend or interrupt the context after unlock (tab switch); nothing else would resume it.
      if (ctx && (ctx as { state?: string }).state !== 'running') resume(false);
      if (!synth && !sampler) return;
      let muted = false;
      try { muted = deps.storage?.getItem(SFX_MUTE_KEY) === '1'; } catch { /* treat as unmuted */ }
      if (muted) return;
      const volume = readVolumes(deps.storage).sfx;
      if (sampler?.play(kind, element, volume)) return;
      synth?.play(kind, element, volume);
    },
    dispose() { disposed = true; detach(); },
  };
}

let shared: Sfx | undefined;

function sharedSfx(): Sfx {
  shared ??= createSfx({
    makeContext: () => {
      const C = (globalThis as { AudioContext?: new () => Ctx }).AudioContext;
      return C ? new C() : undefined;
    },
    loadSynth: () => import('./element-sfx'),
    loadSamples: (ctx) => import('./sample-sfx').then((m) => m.createSampler(ctx as unknown as SampleContext, m.fetchAsset)),
    storage: safeLocalStorage(),
    target: typeof window === 'undefined' ? undefined : window,
  });
  return shared;
}

/** Arms the first-gesture unlock now, so the very first click of a session already unlocks audio for the next cue. */
export function primeSfx(): void {
  sharedSfx();
}

/** Plays the elemental cue; silent before the first gesture, while muted, or without Web Audio. */
export function playSfx(kind: SfxKind, element: Element): void {
  // Test builds only (statically dead in production): e2e asserts what was asked for, whatever the audio device does.
  if (import.meta.env.DEV || import.meta.env.MODE === 'test') {
    const log = (window as { __TTE__?: { sfxLog?: string[] } }).__TTE__?.sfxLog;
    log?.push(`${kind}:${element}`);
  }
  sharedSfx().play(kind, element);
}
