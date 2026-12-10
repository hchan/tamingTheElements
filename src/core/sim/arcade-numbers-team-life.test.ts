import { describe, expect, it } from 'vitest';
import { ARCADE_2V2_LIFE_PM, ARCADE_RACE_NUMBERS, arcadeLifePm } from './arcade-numbers';

/** Pinned team life (2v2 before the x1.3 scale = 3v3 life, then the 2v2 value) of all 24 heroes, as of SIM_VERSION 131 (the 2v2 life re-fit moved 10 rows: lavax, morblass, pax, wispera, quarrak, kindrel, glimmaw, durrok, abyssor, umbrel; the table also sets 3v3 life). */
const TEAM_LIFE: Record<string, readonly [team3: number, team2: number]> = {
  curomo: [4568, 5938],
  cyclonius: [4763, 6191],
  echo: [5077, 6600],
  fiara: [2706, 3517],
  ishimi: [4131, 5370],
  lavax: [2870, 3731],
  morblass: [3456, 4492],
  pax: [2872, 3733],
  rokcore: [1442, 1874],
  sindarosa: [2269, 2949],
  treenoc: [4793, 6230],
  wispera: [4757, 6184],
  kindrel: [5287, 6873],
  nykra: [3443, 4475],
  quarrak: [2429, 3157],
  hyalia: [4495, 5843],
  brazgor: [2240, 2912],
  glimmaw: [4117, 5352],
  durrok: [3198, 4157],
  zephra: [5599, 7278],
  ouroth: [3670, 4771],
  abyssor: [2565, 3334],
  vortigal: [3971, 5162],
  umbrel: [5973, 7764],
};

/** 1v1 life `hpPm` of all 24 heroes as of SIM_VERSION 127 (12 rows changed from v120: nykra, durrok, curomo, treenoc, kindrel, abyssor, wispera, vortigal, ouroth, pax, brazgor, glimmaw). */
const HP_PM_V127: Record<string, number> = {
  curomo: 7172, cyclonius: 4896, echo: 8269, fiara: 4235, ishimi: 5668, lavax: 3680, morblass: 3600, pax: 4953,
  rokcore: 1787, sindarosa: 2708, treenoc: 6789, wispera: 8347, kindrel: 8011, nykra: 7502, quarrak: 3796,
  hyalia: 6969, brazgor: 5348, glimmaw: 6335, durrok: 6528, zephra: 6100, ouroth: 7600, abyssor: 6109,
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

describe('arcade team life (bit-identical across 1v1 life retunes, moved by the SIM_VERSION 131 2v2 re-fit)', () => {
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
