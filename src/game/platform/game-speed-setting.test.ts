import { describe, expect, it } from 'vitest';
import { DEFAULT_GAME_SPEED, GAME_SPEED_KEY, effectiveGameSpeed, readGameSpeed, speedMultiplier, writeGameSpeed } from './game-speed-setting';

const store = (initial?: string) => {
  const m = new Map<string, string>(initial === undefined ? [] : [[GAME_SPEED_KEY, initial]]);
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe('game speed setting', () => {
  it('defaults to normal for nothing or junk, and round-trips', () => {
    expect(readGameSpeed(store())).toBe(DEFAULT_GAME_SPEED);
    expect(readGameSpeed(store('warp'))).toBe(DEFAULT_GAME_SPEED);
    const s = store();
    writeGameSpeed('turbo', s);
    expect(readGameSpeed(s)).toBe('turbo');
  });

  it('is always 1x online and for replays', () => {
    expect(effectiveGameSpeed('turbo', { online: true, replay: false })).toBe(1);
    expect(effectiveGameSpeed('turbo', { online: false, replay: true })).toBe(1);
    expect(effectiveGameSpeed('turbo', { online: false, replay: false })).toBe(speedMultiplier('turbo'));
  });
});
