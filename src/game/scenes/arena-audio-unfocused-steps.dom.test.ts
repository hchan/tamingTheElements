import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { fakeCtx } from '../audio/arcade-audio-testkit';
import { createSceneAudio } from './arena-setup';

// Phaser's sound manager resumes a suspended context on every game step unless it has seen a blur. A fight that opens in a
// window already out of focus gets none, so the hold has to survive those steps (ideas/done/fight-sound-unfocused-steps-1231).

type Manager = new (game: unknown) => { context: unknown };
const specifier = 'node:module'; // not a static import: src has no Node types
const { createRequire } = (await import(/* @vite-ignore */ specifier)) as { createRequire: (from: string) => (id: string) => unknown };
const load = createRequire(import.meta.url);
const phaser = '../../../node_modules/phaser/src';
const EventEmitter = load(`${phaser}/events/EventEmitter.js`) as new () => { emit(event: string, ...args: unknown[]): void };
const VisibilityHandler = load(`${phaser}/core/VisibilityHandler.js`) as (game: unknown) => void;
const SoundManager = load(`${phaser}/sound/webaudio/WebAudioSoundManager.js`) as Manager;

let focused = true;

const fight = () => {
  const held = { state: 'running' };
  const ctx = Object.assign(fakeCtx().ctx, {
    suspend: (): Promise<void> => { held.state = 'suspended'; return Promise.resolve(); },
    resume: (): Promise<void> => { held.state = 'running'; return Promise.resolve(); },
  });
  Object.defineProperty(ctx, 'state', { get: () => held.state });
  Object.assign(ctx, { currentTime: 0, listener: { setPosition: () => undefined }, destination: {} });
  const game = { events: new EventEmitter(), config: { audio: { context: ctx }, autoFocus: false }, isBooted: true, cache: { json: {} } };
  VisibilityHandler(game);
  const sound = new SoundManager(game);
  const arena = createSceneAudio({ sound, cache: { audio: { get: () => undefined } } } as unknown as Phaser.Scene);
  const step = (): void => { game.events.emit('prestep', 0, 16); };
  return { ctx: ctx as unknown as { state: string }, arena, step, held };
};

const blur = (): void => { focused = false; window.onblur?.(new FocusEvent('blur')); window.dispatchEvent(new Event('blur')); };
const focus = (): void => { focused = true; window.onfocus?.(new FocusEvent('focus')); window.dispatchEvent(new Event('focus')); };

describe('the game steps of a fight and its sound', () => {
  beforeEach(() => { vi.spyOn(document, 'hasFocus').mockImplementation(() => focused); });
  afterEach(() => { vi.restoreAllMocks(); });

  it('stays silent over the steps of a fight opened out of focus, and plays from the focus on', () => {
    focused = false;
    const { ctx, arena, step } = fight();
    step();
    expect(ctx.state).toBe('suspended');
    focus();
    expect(ctx.state).toBe('running');
    blur();
    step();
    expect(ctx.state).toBe('suspended');
    focus();
    expect(ctx.state).toBe('running');
    arena?.dispose();
  });

  it('brings back a context the system held in a focused window on the next step', () => {
    focused = true;
    const { ctx, arena, step, held } = fight();
    for (const state of ['suspended', 'interrupted']) {
      held.state = state;
      step();
      expect(ctx.state).toBe('running');
    }
    arena?.dispose();
  });
});
