import { describe, expect, it } from 'vitest';
import { DEFAULT_GAME_SPEED, GAME_SPEED_KEY, type GameSpeedId, effectiveGameSpeed, readGameSpeed, speedMultiplier, writeGameSpeed } from './game-speed-setting';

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

  it('returns the default when getItem throws', () => {
    const throwing = {
      getItem: () => {
        throw new Error('denied');
      },
    };
    expect(readGameSpeed(throwing)).toBe(DEFAULT_GAME_SPEED);
  });

  it('does not throw out of writeGameSpeed when setItem throws', () => {
    const throwing = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
    };
    expect(() => {
      writeGameSpeed('fast', throwing);
    }).not.toThrow();
  });

  it('copes with an undefined store for read and write', () => {
    expect(readGameSpeed(undefined)).toBe(DEFAULT_GAME_SPEED);
    expect(() => {
      writeGameSpeed('fast', undefined);
    }).not.toThrow();
  });

  it('treats an unknown id as 1x', () => {
    expect(speedMultiplier('warp' as GameSpeedId)).toBe(1);
  });

  it('is always 1x online and for replays', () => {
    expect(effectiveGameSpeed('turbo', { online: true, replay: false })).toBe(1);
    expect(effectiveGameSpeed('turbo', { online: false, replay: true })).toBe(1);
    expect(effectiveGameSpeed('turbo', { online: false, replay: false })).toBe(speedMultiplier('turbo'));
  });
});
