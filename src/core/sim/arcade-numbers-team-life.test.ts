import { describe, expect, it } from 'vitest';
import { ARCADE_2V2_LIFE_PM, ARCADE_3V3_LIFE_ADJ_PM, ARCADE_RACE_NUMBERS, arcadeLifePm } from './arcade-numbers';

/** Pinned team life (2v2 before the x1.3 scale = 3v3 life, then the 2v2 value) of all 24 heroes, as of SIM_VERSION 135 (3v3 column includes ARCADE_3V3_LIFE_ADJ_PM; 2v2 column unchanged since v132; the 2v2 life re-fit moved 10 rows: lavax, morblass, pax, wispera, quarrak, kindrel, glimmaw, durrok, abyssor, umbrel; the table also sets 3v3 life). SIM_VERSION 192 moved the 2v2 life of echo, ishimi, brazgor, vortigal and quarrak, and re-fit the 3v3 column against the 3v3 tournament (fiara, kindrel, ouroth, vortigal and zephra keep their 3v3 life). */
const TEAM_LIFE: Record<string, readonly [team3: number, team2: number]> = {
  curomo: [4376, 5938],
  cyclonius: [4048, 6191],
  echo: [5330, 6847],
  fiara: [3030, 3517],
  ishimi: [4226, 5135],
  lavax: [3495, 3731],
  morblass: [3507, 4492],
  pax: [3009, 3733],
  rokcore: [1294, 1874],
  sindarosa: [2005, 2949],
  treenoc: [5032, 6230],
  wispera: [4923, 6184],
  kindrel: [5287, 6873],
  nykra: [3959, 4475],
  quarrak: [2346, 3019],
  hyalia: [4441, 5843],
  brazgor: [2277, 2814],
  glimmaw: [3499, 5352],
  durrok: [3357, 4157],
  zephra: [5599, 7278],
  ouroth: [3670, 4771],
  abyssor: [2949, 3334],
  vortigal: [3971, 5395],
  umbrel: [5901, 7764],
};

/** 1v1 life `hpPm` of all 24 heroes: the SIM_VERSION 127 values (12 rows changed from v120: nykra, durrok, curomo, treenoc, kindrel, abyssor, wispera, vortigal, ouroth, pax, brazgor, glimmaw), with treenoc raised 6789 -> 6987 at SIM_VERSION 185 and quarrak 3796 -> 3872 at SIM_VERSION 192. */
const HP_PM_V127: Record<string, number> = {
  curomo: 7172, cyclonius: 4896, echo: 8269, fiara: 4235, ishimi: 5668, lavax: 3680, morblass: 3600, pax: 4953,
  rokcore: 1787, sindarosa: 2708, treenoc: 6987, wispera: 8347, kindrel: 8011, nykra: 7502, quarrak: 3872,
  hyalia: 6969, brazgor: 5348, glimmaw: 6335, durrok: 6528, zephra: 6100, ouroth: 7298, abyssor: 6109,
  vortigal: 6860, umbrel: 8296,
};

describe('arcade 1v1 life (SIM_VERSION 127)', () => {
  for (const [slug, hp] of Object.entries(HP_PM_V127)) {
    it(`${slug}: hpPm ${String(hp)}`, () => {
      expect((ARCADE_RACE_NUMBERS[slug] ?? [0])[0]).toBe(hp);
      expect(arcadeLifePm(hp, 1, slug)).toBe(hp);
    });
  }
});

describe('arcade team life (bit-identical across 1v1 life retunes, moved by the SIM_VERSION 132 2v2 re-fit)', () => {
  it('pins all 24 heroes', () => {
    expect(Object.keys(TEAM_LIFE)).toHaveLength(24);
  });
  for (const [slug, [team3, team2]] of Object.entries(TEAM_LIFE)) {
    it(`${slug}: 3v3 life ${String(team3)}, 2v2 life ${String(team2)}`, () => {
      const hp = (ARCADE_RACE_NUMBERS[slug] ?? [0])[0];
      expect(arcadeLifePm(hp, 3, slug)).toBe(team3);
      expect(arcadeLifePm(hp, 2, slug)).toBe(team2);
      expect(ARCADE_2V2_LIFE_PM[slug] ?? 600).toBeGreaterThan(0);
    });
  }
});

describe('arcade 3v3 life adjustment (SIM_VERSION 135)', () => {
  it('only moves team size 3: 1v1 and 2v2 life ignore the table, 3v3 is the 2v2 table times the adjustment', () => {
    for (const [slug, adj] of Object.entries(ARCADE_3V3_LIFE_ADJ_PM)) {
      const hp = (ARCADE_RACE_NUMBERS[slug] ?? [0])[0];
      const base = Math.floor((hp * (ARCADE_2V2_LIFE_PM[slug] ?? 600)) / 1000);
      expect(arcadeLifePm(hp, 3, slug)).toBe(Math.floor((base * adj) / 1000));
      expect(arcadeLifePm(hp, 2, slug)).toBe(Math.floor((base * 1300) / 1000));
      expect(arcadeLifePm(hp, 1, slug)).toBe(hp);
    }
  });
  it('is a per-race table, not a flat scale: some rows raise life, some lower it, none is 1.3x', () => {
    const adj = Object.values(ARCADE_3V3_LIFE_ADJ_PM);
    expect(adj.some((a) => a > 1000)).toBe(true);
    expect(adj.some((a) => a < 1000)).toBe(true);
    expect(Math.max(...adj)).toBeLessThan(1300);
  });
});
