import { describe, expect, it } from 'vitest';
import { createStageMusic, musicElementOf, type MusicPlayerLike } from './stage-music-hook';
import type { MusicHost } from './stage-music-player';

function setup(unlocked: boolean) {
  const calls: string[] = [];
  const host = { isUnlocked: unlocked, muted: false } as unknown as { isUnlocked: boolean } & MusicHost;
  const made: string[] = [];
  const player: MusicPlayerLike = { start: () => calls.push('start'), tick: () => calls.push('tick'), dispose: () => calls.push('dispose') };
  return { calls, host, made, make: (_h: MusicHost, e: string) => (made.push(e), player) };
}

describe('stage music hook', () => {
  it('maps stage elements and rejects unknown ones', () => {
    expect(musicElementOf('fire')).toBe('fire');
    expect(musicElementOf('earth')).toBe('earth');
    expect(musicElementOf('lava')).toBeUndefined();
    expect(musicElementOf(undefined)).toBeUndefined();
  });

  it('returns undefined without audio or a scored stage', () => {
    const s = setup(true);
    expect(createStageMusic(undefined, 'fire', s.make)).toBeUndefined();
    expect(createStageMusic(s.host, undefined, s.make)).toBeUndefined();
    expect(s.made).toEqual([]);
  });

  it('starts only after unlock, then ticks', () => {
    const s = setup(false);
    const m = createStageMusic(s.host, 'water', s.make);
    if (!m) throw new Error('no music');
    m.tick();
    expect(s.calls).toEqual([]);
    s.host.isUnlocked = true;
    m.tick();
    m.tick();
    expect(s.made).toEqual(['water']);
    expect(s.calls).toEqual(['start', 'tick', 'tick']);
  });

  it('dispose cuts the score once and silences later ticks', () => {
    const s = setup(true);
    const m = createStageMusic(s.host, 'air', s.make);
    if (!m) throw new Error('no music');
    m.tick();
    m.dispose();
    m.dispose();
    m.tick();
    expect(s.calls).toEqual(['start', 'tick', 'dispose']);
  });
});
