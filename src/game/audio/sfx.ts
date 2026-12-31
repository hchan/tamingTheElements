import type { Element } from '@core/index';
import { safeLocalStorage } from '../platform/storage/local-save-store';
import { readVolumes } from '../platform/volume-setting';
import { readMuted } from '../platform/mute-choice';
import { SFX_MUTE_KEY } from '../platform/mute-key';
import { limiterFor, type Limiter } from './limiter';
import type { SfxContext, SfxKind, Synth } from './element-sfx';
import type { SampleContext, Sampler } from './sample-sfx';

/**
 * `playSfx(kind, element)`: the one call UI clicks, sim-event views and future abilities (a Cleanse, see
 * ideas/done/elemental-cleanse.md) use for the elemental sound vocabulary. This file is tiny and eager; the
 * synth is the lazy `element-sfx` chunk, fetched on the first gesture. Nothing is created before a user gesture
 * (autoplay policy): until then `playSfx` is a silent no-op, and the first pointer, key or touch creates and resumes
 * the AudioContext and loads the synth (that gesture's own cue is skipped). Honours the saved mute flag and the
 * Settings sound-effect volume. A cue with a generated sample (`sample-sfx.ts`, a second lazy chunk, tools/assets/sound-gen) plays
 * that; every other cue, and any cue whose sample failed to load, falls back to the synth voice. This context lives as
 * long as the page, so it also plays the battle's match-end sound (`sharedTail`), which outlasts the battle's own.
 */
export type { SfxKind } from './element-sfx';

/** The one mute key literal lives in `platform/mute-key.ts` (tiny, DOM-free), shared with `arena-audio.ts`. */
export { SFX_MUTE_KEY };

type Ctx = SfxContext & { resume?(): Promise<void> | void };
type Target = {
  addEventListener(t: string, l: () => void, o?: { capture?: boolean }): void;
  removeEventListener(t: string, l: () => void, o?: { capture?: boolean }): void;
};
/** The page's window, read through `globalThis`: node-side repo tests reach this file through `arena-audio.ts`. */
type Page = Target & { readonly location: { readonly hash: string }; readonly __TTE__?: { sfxLog?: string[] } };
const page = (): Page | undefined => (globalThis as { window?: Page }).window;

export interface SfxDeps {
  /** Creates the AudioContext (undefined where Web Audio is missing). */
  readonly makeContext: () => Ctx | undefined;
  readonly loadSynth: () => Promise<{ createSynth(ctx: SfxContext, dest?: unknown): Synth }>;
  /** Optional: loads the sampled cues for the context, playing into `dest` (absent: synth only). */
  readonly loadSamples?: (ctx: Ctx, dest: unknown) => Promise<Sampler>;
  readonly storage: Pick<Storage, 'getItem'> | undefined;
  readonly target: Target | undefined;
  /** The window, watched for focus and route (absent: never out of focus, and the main menu never cuts the tail). */
  readonly page?: Target & { readonly location: { readonly hash: string } };
}

/** A sound that outlives the screen that started it: one at a time, at the effects volume. */
export interface TailPlayer {
  /** False when there is no running context (no gesture, no Web Audio, held), so the caller plays it itself. */
  readonly play: (buffer: unknown) => boolean;
  readonly stop: () => void;
}

export interface Sfx {
  play(kind: SfxKind, element: Element): void;
  /** A menu control was clicked: cuts the tail (the player has moved on from the results), then plays. */
  menu(kind: SfxKind, element: Element): void;
  /** Plays a decoded buffer on this page-long context (see `TailPlayer`); a menu click, the main menu or losing focus cuts it. */
  playTail(buffer: unknown): boolean;
  stopTail(): void;
  /** Removes the listeners (test teardown). */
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
  /** The one limiter of this context: the synth, the samples and the tail all leave through it. */
  let limiter: Limiter | undefined;
  const output = (c: Ctx): unknown => (limiter ??= limiterFor(c)).input;
  /** Asks the one context to run. `gesture` listeners are detached while it is pending and re-armed if the resume is refused. */
  const resume = (gesture: boolean): void => {
    if (!ctx) return;
    if (gesture) detach();
    const refused = (): void => { if (gesture) attach(); };
    try {
      void Promise.resolve(ctx.resume?.()).catch(refused);
    } catch { refused(); /* a throwing resume must not stop the synth load */ }
  };
  /** Failed requests for the sampled cues. After the first one the next cue asks once more. */
  let sampleFailures = 0;
  const loadSamples = (c: Ctx): void => {
    deps.loadSamples?.(c, output(c)).then((s) => { if (!disposed) sampler = s; }).catch(() => { sampleFailures++; });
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
    deps.loadSynth().then((m) => { if (!disposed) synth = m.createSynth(c, output(c)); }).catch(() => {
      // Offline or a stale deploy hash: allow the next gesture (not a loop) to retry the chunk import.
      loading = false;
      attach();
    });
    loadSamples(c);
  }
  attach();
  let tail: { stop(): void } | undefined;
  const stopTail = (): void => { tail?.stop(); tail = undefined; };
  const onRoute = (): void => { const h = deps.page?.location.hash; if (h === '#main' || h === '') stopTail(); };
  const muted = (): boolean => readMuted(deps.storage);
  // Out of focus: Phaser holds the battle's context, so this one says nothing either, and a sound already playing is cut.
  let away = false;
  const onBlur = (): void => { away = true; stopTail(); };
  const onFocus = (): void => { away = false; };
  const watched = [['hashchange', onRoute], ['blur', onBlur], ['focus', onFocus]] as const;
  for (const [t, l] of watched) deps.page?.addEventListener(t, l);
  /** Safari can suspend or interrupt the context after unlock (tab switch); nothing else would resume it. */
  const wake = (): void => { if (ctx && (ctx as { state?: string }).state !== 'running') resume(false); };
  /** Not running (no user activation yet, or interrupted): a source started now would wait and burst later. */
  const held = (): boolean => ((ctx as { state?: string } | undefined)?.state ?? 'running') !== 'running';
  const play = (kind: SfxKind, element: Element): void => {
    if (away) return;
    wake();
    if (sampleFailures === 1 && ctx) { sampleFailures++; loadSamples(ctx); }
    if (!synth && !sampler) return;
    if (held() || muted()) return;
    const volume = readVolumes(deps.storage).sfx;
    if (sampler?.play(kind, element, volume)) return;
    synth?.play(kind, element, volume);
  };
  return {
    get ready() { return synth !== undefined; },
    play,
    menu(kind, element) { stopTail(); play(kind, element); },
    playTail(buffer) {
      if (!ctx) return false;
      wake();
      stopTail();
      if (away || muted()) return true;
      if (held()) return false;
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      gain.gain.value = readVolumes(deps.storage).sfx;
      source.buffer = buffer;
      source.connect(gain);
      gain.connect(output(ctx));
      source.start();
      tail = source;
      return true;
    },
    stopTail,
    dispose() {
      disposed = true;
      detach();
      stopTail();
      for (const [t, l] of watched) deps.page?.removeEventListener(t, l);
    },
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
    loadSamples: (ctx, dest) => import('./sample-sfx').then((m) => m.createSampler(ctx as unknown as SampleContext, m.fetchAsset, undefined, dest)),
    storage: safeLocalStorage(),
    target: page(),
    page: page(),
  });
  return shared;
}

/** The page-long context's tail player, for the battle's match-end sound. */
export const sharedTail: TailPlayer = {
  play: (buffer) => sharedSfx().playTail(buffer),
  stop: () => { sharedSfx().stopTail(); },
};

/** Arms the first-gesture unlock now, so the very first click of a session already unlocks audio for the next cue. */
export function primeSfx(): void {
  sharedSfx();
}

/** `playSfx` for a clicked menu control (`installUiSfx`): also cuts the last match's end sound. */
export function playMenuSfx(kind: SfxKind, element: Element): void {
  sharedTail.stop();
  playSfx(kind, element);
}

/** Plays the elemental cue; silent before the first gesture, while muted, out of focus, or without Web Audio. */
export function playSfx(kind: SfxKind, element: Element): void {
  // Test builds only (statically dead in production): e2e asserts what was asked for, whatever the audio device does.
  if (import.meta.env.DEV || import.meta.env.MODE === 'test') {
    const log = page()?.__TTE__?.sfxLog;
    log?.push(`${kind}:${element}`);
  }
  sharedSfx().play(kind, element);
}
