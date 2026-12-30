import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { fakeCtx } from '../audio/arcade-audio-testkit';
import { createSceneAudio } from './arena-setup';

// Phaser resumes the sound 100 ms after a tab is shown again, also when the window is still out of focus. Its real visibility
// handler and sound manager drive our scene audio here (ideas/done/fight-sound-shown-unfocused-1229).

type Manager = new (game: unknown) => { context: unknown };
const specifier = 'node:module'; // not a static import: src has no Node types
const { createRequire } = (await import(/* @vite-ignore */ specifier)) as { createRequire: (from: string) => (id: string) => unknown };
const load = createRequire(import.meta.url);
const phaser = '../../../node_modules/phaser/src';
const EventEmitter = load(`${phaser}/events/EventEmitter.js`) as new () => { emit(event: string): void };
const VisibilityHandler = load(`${phaser}/core/VisibilityHandler.js`) as (game: unknown) => void;
const SoundManager = load(`${phaser}/sound/webaudio/WebAudioSoundManager.js`) as Manager;

let focused = true;
let hidden = false;

const fight = () => {
  const held = { state: 'running' };
  const ctx = Object.assign(fakeCtx().ctx, {
    suspend: (): Promise<void> => { held.state = 'suspended'; return Promise.resolve(); },
    resume: (): Promise<void> => { held.state = 'running'; return Promise.resolve(); },
  });
  Object.defineProperty(ctx, 'state', { get: () => held.state });
  const listener = { setValueAtTime: () => undefined };
  Object.assign(ctx, { currentTime: 0, listener, destination: {} });
  const game = { events: new EventEmitter(), config: { audio: { context: ctx }, autoFocus: false }, isBooted: true, cache: { json: {} } };
  VisibilityHandler(game);
  const sound = new SoundManager(game);
  const arena = createSceneAudio({ sound, cache: { audio: { get: () => undefined } } } as unknown as Phaser.Scene);
  return { ctx: ctx as unknown as { state: string }, arena };
};

const blur = (): void => { focused = false; window.onblur?.(new FocusEvent('blur')); window.dispatchEvent(new Event('blur')); };
const focus = (): void => { focused = true; window.onfocus?.(new FocusEvent('focus')); window.dispatchEvent(new Event('focus')); };
const show = (shown: boolean): void => { hidden = !shown; document.dispatchEvent(new Event('visibilitychange')); };

describe('a tab shown again while the window is out of focus', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    focused = true;
    hidden = false;
    vi.spyOn(document, 'hasFocus').mockImplementation(() => focused);
    vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
  });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it('stays silent until the window gets the focus', () => {
    const { ctx, arena } = fight();
    blur();
    show(false);
    show(true);
    vi.advanceTimersByTime(200);
    expect(ctx.state).toBe('suspended');
    focus();
    expect(ctx.state).toBe('running');
    arena?.dispose();
  });

  it('plays when shown in a focused window', () => {
    const { ctx, arena } = fight();
    show(false);
    show(true);
    vi.advanceTimersByTime(200);
    expect(ctx.state).toBe('running');
    arena?.dispose();
  });

  it('leaves the sound alone once the battle is gone', () => {
    const { ctx, arena } = fight();
    arena?.dispose();
    blur();
    show(false);
    show(true);
    vi.advanceTimersByTime(200);
    expect(ctx.state).toBe('running'); // Phaser's own resume, with no scene to hold it
  });
});
