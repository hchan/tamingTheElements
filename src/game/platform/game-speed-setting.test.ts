import { describe, expect, it } from 'vitest';
import { memoryStore } from './memory-store-kit';
import { DEFAULT_GAME_SPEED, GAME_SPEEDS, GAME_SPEED_KEY, type GameSpeedId, effectiveGameSpeed, readGameSpeed, speedMultiplier, writeGameSpeed } from './game-speed-setting';

const store = (initial?: string) => {
  const s = memoryStore();
  if (initial !== undefined) s.data.set(GAME_SPEED_KEY, initial);
  return s;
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

  it('pins the exact multiplier per setting', () => {
    expect(speedMultiplier('normal')).toBe(1);
    expect(speedMultiplier('fast')).toBe(1.25);
    expect(speedMultiplier('turbo')).toBe(1.5);
    expect(GAME_SPEEDS.map((s) => [s.id, s.multiplier])).toEqual([
      ['normal', 1],
      ['fast', 1.25],
      ['turbo', 1.5],
    ]);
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
