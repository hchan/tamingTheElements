import { afterEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { fakeCtx } from '../audio/arcade-audio-testkit';
import { createSceneAudio } from './arena-setup';

// A fight that opens in a window out of focus gets no blur event, so nothing else holds its sound (ideas/done/fight-sound-unfocused-start-1229).

const open = (focused: boolean) => {
  const window = new EventTarget();
  vi.stubGlobal('window', window);
  vi.stubGlobal('document', { hasFocus: () => focused });
  const held = { state: 'running' };
  const suspend = vi.fn(() => { held.state = 'suspended'; return Promise.resolve(); });
  const resume = vi.fn(() => { held.state = 'running'; return Promise.resolve(); });
  const ctx = Object.assign(fakeCtx().ctx, { suspend, resume });
  Object.defineProperty(ctx, 'state', { get: () => held.state });
  const scene = { sound: { context: ctx }, cache: { audio: { get: () => undefined } } } as unknown as Phaser.Scene;
  const arena = createSceneAudio(scene);
  return { window, ctx, arena, suspend, resume };
};

describe('a fight that starts in a window out of focus', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('holds its sound until the window gets the focus', () => {
    const { window, ctx, arena } = open(false);
    expect(ctx.state).toBe('suspended');
    expect(arena?.audio.canPlay).toBe(false);
    window.dispatchEvent(new Event('focus'));
    expect(ctx.state).toBe('running');
    expect(arena?.audio.canPlay).toBe(true);
  });

  it('stops listening with the battle', () => {
    const { window, arena, resume } = open(false);
    arena?.dispose();
    window.dispatchEvent(new Event('focus'));
    expect(resume).not.toHaveBeenCalled();
  });

  it('plays at once in a focused window', () => {
    const { arena, suspend } = open(true);
    expect(suspend).not.toHaveBeenCalled();
    expect(arena?.audio.canPlay).toBe(true);
  });
});
