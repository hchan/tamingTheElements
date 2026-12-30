import { describe, expect, it } from 'vitest';
import { heroesNote, heroesReport, parseHeroes, pickHeroes } from '../../tools/sim/balance-heroes';

const races = ['fiara', 'treenoc', 'curomo'];

describe('balance --heroes', () => {
  it('splits repeated comma lists, trims and drops repeats', () => {
    expect(parseHeroes(['treenoc, fiara', 'fiara'], races)).toEqual(['treenoc', 'fiara']);
    expect(parseHeroes([], races)).toEqual([]);
  });

  it('refuses an unknown or empty name', () => {
    expect(() => parseHeroes(['fiara,pax'], races)).toThrow('unknown hero "pax"');
    expect(() => parseHeroes(['fiara,'], races)).toThrow('unknown hero ""');
    expect(() => parseHeroes(['Fiara'], races)).toThrow('unknown hero "Fiara"');
  });

  it('keeps only the listed rows, sorted by race id', () => {
    const rows = pickHeroes({ treenoc: 0.4, curomo: 0.9, fiara: 0.6 }, ['treenoc', 'fiara']);
    expect(Object.entries(rows)).toEqual([['fiara', 0.6], ['treenoc', 0.4]]);
  });

  it('adds up stalemates and timeouts of the fights played and says it is partial', () => {
    const t = {
      matches: 8,
      ranking: [{ race: 'curomo', winRate: 0.9 }, { race: 'fiara', winRate: 0.5 }],
      pairs: [{ endReasons: { stalemate: 1, timeout: 2 } }, { endReasons: { stalemate: 3, timeout: 0 } }],
    } as unknown as Parameters<typeof heroesReport>[0];
    const report = heroesReport(t, {} as Parameters<typeof heroesReport>[1], ['fiara'], 40);
    expect(report).toMatchObject({ matches: 8, fullMatches: 40, stalemates: 4, timeouts: 2, winRates: { fiara: 0.5 } });
    expect(report.winRates).not.toHaveProperty('curomo');
    expect(heroesNote(report)).toContain('--heroes fiara: played 8 of 40 matches.');
  });
});
