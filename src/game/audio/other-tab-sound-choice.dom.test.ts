import { afterEach, describe, expect, it } from 'vitest';
import { createArenaAudio, MUTE_STORAGE_KEY } from './arena-audio';
import type { AudioContextLike } from './audio-manager';
import { VOLUME_KEY } from '../platform/volume-setting';

/** Settings in another tab changes mute or a volume while a fight's sound is up: the fight follows, as Reduce motion does. */

function fakeCtx(): AudioContextLike {
  return {
    state: 'running',
    destination: {},
    currentTime: 0,
    resume: () => Promise.resolve(),
    createGain: () => ({ gain: { value: 1 }, connect: () => undefined }),
    createBufferSource: () => ({ buffer: null, connect: () => undefined, start: () => undefined }),
  };
}

function fight() {
  const arena = createArenaAudio({ ctx: fakeCtx(), buffer: () => undefined, gestures: window, storage: localStorage });
  if (!arena) throw new Error('no audio');
  return arena;
}

/** What this tab gets when another one saves `key`. */
function savedElsewhere(key: string, value: string): void {
  localStorage.setItem(key, value);
  window.dispatchEvent(new StorageEvent('storage', { key, newValue: value }));
}

afterEach(() => { localStorage.clear(); });

describe('a sound choice saved in another tab during a fight', () => {
  it('mutes and unmutes the running fight', () => {
    const arena = fight();
    const { audio } = arena;
    savedElsewhere(MUTE_STORAGE_KEY, '1');
    expect(audio.muted).toBe(true);
    savedElsewhere(MUTE_STORAGE_KEY, '0');
    expect(audio.muted).toBe(false);
    arena.dispose();
  });

  it('sets the running fight to the new volumes', () => {
    const arena = fight();
    const { audio } = arena;
    savedElsewhere(VOLUME_KEY, JSON.stringify({ music: 0, sfx: 0.25 }));
    expect(audio.buses.sfx.gain.value).toBe(0.25);
    expect(audio.buses.music.gain.value).toBe(0);
    arena.dispose();
  });

  it('is not followed once the fight is gone', () => {
    const arena = fight();
    const { audio } = arena;
    arena.dispose();
    savedElsewhere(MUTE_STORAGE_KEY, '1');
    expect(audio.muted).toBe(false);
  });
});
