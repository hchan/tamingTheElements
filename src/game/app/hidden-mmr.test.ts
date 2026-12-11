import { describe, expect, it } from 'vitest';
import {
  canPair,
  MMR_K_PROVISIONAL,
  MMR_K_SETTLED,
  MMR_PROVISIONAL_GAMES,
  MMR_START,
  mmrK,
  newHiddenMmr,
  PAIR_BASE_WINDOW,
  PAIR_MAX_WINDOW,
  pairingDistance,
  pairingWindow,
  updateHiddenMmr,
} from './hidden-mmr';

describe('hidden MMR', () => {
  it('starts at the base rating with no games', () => {
    expect(newHiddenMmr()).toEqual({ mmr: MMR_START, games: 0 });
  });

  it('provisional K applies for the first games, then settles', () => {
    expect(mmrK(0)).toBe(MMR_K_PROVISIONAL);
    expect(mmrK(MMR_PROVISIONAL_GAMES - 1)).toBe(MMR_K_PROVISIONAL);
    expect(mmrK(MMR_PROVISIONAL_GAMES)).toBe(MMR_K_SETTLED);
  });

  it('an even win moves half of K and counts a game', () => {
    const r = updateHiddenMmr(newHiddenMmr(), MMR_START, 'win');
    expect(r).toEqual({ mmr: MMR_START + MMR_K_PROVISIONAL / 2, games: 1 });
  });

  it('beating a stronger opponent gains more than beating a weaker one', () => {
    const me = { mmr: 1500, games: 20 };
    const up = updateHiddenMmr(me, 1800, 'win').mmr - me.mmr;
    const down = updateHiddenMmr(me, 1200, 'win').mmr - me.mmr;
    expect(up).toBeGreaterThan(down);
  });

  it('a draw between equals changes nothing but the game count', () => {
    expect(updateHiddenMmr({ mmr: 1600, games: 12 }, 1600, 'draw')).toEqual({ mmr: 1600, games: 13 });
  });

  it('never drops below the floor', () => {
    expect(updateHiddenMmr({ mmr: 3, games: 0 }, 3, 'loss').mmr).toBe(0);
  });

  it('pairing distance is symmetric and absolute', () => {
    expect(pairingDistance(1400, 1550)).toBe(150);
    expect(pairingDistance(1550, 1400)).toBe(150);
  });

  it('the window widens with waiting and is capped', () => {
    expect(pairingWindow(0)).toBe(PAIR_BASE_WINDOW);
    expect(pairingWindow(-5)).toBe(PAIR_BASE_WINDOW);
    expect(pairingWindow(10)).toBeGreaterThan(pairingWindow(0));
    expect(pairingWindow(10_000)).toBe(PAIR_MAX_WINDOW);
  });

  it('canPair admits a wide gap only after waiting', () => {
    expect(canPair(1500, 1700, 0, 0)).toBe(false);
    expect(canPair(1500, 1700, 20, 0)).toBe(true);
    expect(canPair(1500, 1700, 0, 20)).toBe(true);
  });

  it('treats a non-finite wait as 0', () => {
    expect(pairingWindow(NaN)).toBe(PAIR_BASE_WINDOW);
    expect(pairingWindow(Infinity)).toBe(PAIR_BASE_WINDOW);
    expect(canPair(1500, 1500, NaN, 0)).toBe(true);
  });
});
