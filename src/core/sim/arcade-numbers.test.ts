import { describe, expect, it } from 'vitest';
import { ALL_ABILITIES } from '../data/abilities-all';
import { SNAG_ABILITY } from '../data/arcade';
import { CHARACTER_HEIGHT } from '../data/chapters';
import { CHARACTERS, getCharacter, isLegacyCharacter } from '../data/characters';
import { characterId } from '../data/ids';
import { sizeLifePm, sizeOfSlug } from '../data/size';
import { DEFAULT_SIM_FLAGS } from '../flags';
import { compareStrings } from '../math/compare';
import { combatantStats } from '../rules/progression';
import { ARCADE_3V3_LIFE_ADJ_PM, ARCADE_COOLDOWN_TICKS, ARCADE_RACE_DEFAULT, ARCADE_2V2_LIFE_DEFAULT_PM, ARCADE_2V2_LIFE_PM, ARCADE_2V2_LIFE_SCALE_PM, ARCADE_RACE_NUMBERS, arcadeLifePm, arcadeRaceNumbers, ARCADE_SUPER_PM, arcadeSuperPm, cooldownTicksFor, FIRE_BLAST_ABILITY, fireBlastAlphaPm, fireBlastFadePm } from './arcade-numbers';
import { createMatch, type MatchSetup } from './match';

/** The 12 playable races (Arcade Versus and the tournaments): every character but the void ones. */
const PLAYABLE = CHARACTERS.filter((c) => c.element !== 'void').map((c) => String(c.id));
/** The World Tour's final boss, the one non-playable row (FUN-DESIGN 2.18). */
const BOSS = 'eternal-void';

/** Sanity bounds of the Arcade numbers (FUN-DESIGN 2.13): no race below Classic life, none a one-shot or a wall. */
const HP_PM = { min: 1000, max: 9000 };
const DAMAGE_PM = { min: 300, max: 3000 };

function setup(race: string, arcade: boolean, xp = 1): MatchSetup {
  return {
    simVersion: 0, seed: 3, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: arcade }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(race), xp }], p2: [{ character: characterId('dummy'), xp }],
  };
}

describe('Arcade numbers table (FUN-DESIGN 2.13, WP-arcade-numbers)', () => {
  it('has exactly one row per playable race, plus the Tour boss', () => {
    expect(Object.keys(ARCADE_RACE_NUMBERS).sort(compareStrings)).toEqual([...PLAYABLE, BOSS].sort(compareStrings));
  });

  it('holds integer per-mille values inside the bounds', () => {
    const rows = Object.entries({ ...ARCADE_RACE_NUMBERS, default: ARCADE_RACE_DEFAULT }).filter(([race]) => race !== BOSS);
    for (const [race, [hpPm, damagePm]] of rows) {
      expect([race, Number.isInteger(hpPm), Number.isInteger(damagePm)]).toEqual([race, true, true]);
      expect(hpPm, race).toBeGreaterThanOrEqual(HP_PM.min);
      expect(hpPm, race).toBeLessThanOrEqual(HP_PM.max);
      expect(damagePm, race).toBeGreaterThanOrEqual(DAMAGE_PM.min);
      expect(damagePm, race).toBeLessThanOrEqual(DAMAGE_PM.max);
    }
  });

  it('falls back to the default row for races outside the table', () => {
    expect(arcadeRaceNumbers('dummy')).toBe(ARCADE_RACE_DEFAULT);
    expect(arcadeRaceNumbers('sindarosa')).toBe(ARCADE_RACE_NUMBERS['sindarosa']);
  });

  it('the Tour boss is a lone 775 HP Void with legacy damage (FUN-DESIGN 2.18, boss probe)', () => {
    expect(arcadeRaceNumbers(BOSS)).toEqual([775, 1000]);
    // At 0 XP, as the Tour sets up every fighter (arcadeSetup); Classic keeps the legacy 1000.
    expect(createMatch(setup(BOSS, true, 0)).state.maxHp[0]).toBe(775);
    expect(createMatch(setup(BOSS, false, 0)).state.maxHp[0]).toBe(1000);
  });

  it('Classic keeps the legacy max health; Arcade floors hpPm of it, at any level', () => {
    for (const race of [...PLAYABLE, BOSS]) {
      for (const xp of [1, 37]) {
        const legacy = combatantStats(getCharacter(characterId(race)), xp, 'player', 1).maxHealth;
        if (isLegacyCharacter(characterId(race))) {
          const classic = createMatch(setup(race, false, xp)).state;
          expect([race, classic.maxHp[0], classic.hp[0], classic.restCap[0]]).toEqual([race, legacy, legacy, legacy]);
        }
        const want = Math.floor((Math.floor((legacy * arcadeRaceNumbers(race)[0]) / 1000) * sizeLifePm(sizeOfSlug(characterId(race)))) / 1000);
        const arcade = createMatch(setup(race, true, xp)).state;
        expect([race, arcade.maxHp[0], arcade.hp[0], arcade.restCap[0]]).toEqual([race, want, want, want]);
      }
    }
  });

  it('cooldown overrides: Classic always gets the legacy cooldown; Arcade only changes the listed projectile slots and Snag', () => {
    const defs = ALL_ABILITIES;
    for (const def of defs) {
      expect([def.id, cooldownTicksFor(def, false)]).toEqual([def.id, def.cooldownTicks]);
      expect([def.id, cooldownTicksFor(def, true)]).toEqual([def.id, ARCADE_COOLDOWN_TICKS[def.id] ?? def.cooldownTicks]);
    }
    for (const [slug, ticks] of Object.entries(ARCADE_COOLDOWN_TICKS)) {
      const def = defs.find((d) => d.id === slug);
      const kind = slug === SNAG_ABILITY || slug === 'wyrm-coil' ? 'melee' : slug === 'ice-blast' ? 'debuff' : 'range';
      expect([slug, def?.kind]).toEqual([slug, kind]);
      expect(Number.isInteger(ticks) && (ticks ?? 0) > 0).toBe(true);
    }
  });
});

describe('SIM_VERSION 127 retune (supersedes the v120 pins; sindarosa is the unchanged v118 row)', () => {
  it('pins the retuned [life, damage] rows and the 2v2 team-life per-mille of the moved heroes', () => {
    expect(arcadeRaceNumbers('brazgor')).toEqual([5348, 850]);
    expect(arcadeRaceNumbers('ouroth')).toEqual([7298, 1264]);
    expect(arcadeRaceNumbers('kindrel')).toEqual([8011, 1537]);
    expect(arcadeRaceNumbers('nykra')).toEqual([7502, 1215]);
    expect(arcadeRaceNumbers('sindarosa')).toEqual([2708, 760]);
    expect([1, 3, 2].map((n) => arcadeLifePm(arcadeRaceNumbers('sindarosa')[0], n, 'sindarosa'))).toEqual([2708, 2005, 2949]); // 3v3 2359 before SIM_VERSION 192
    expect([1, 3, 2].map((n) => arcadeLifePm(arcadeRaceNumbers('brazgor')[0], n, 'brazgor'))).toEqual([5348, 2277, 2814]); // 3v3 2240 and 2v2 2912 before SIM_VERSION 192
    expect(ARCADE_2V2_LIFE_PM['kindrel']).toBe(660);
    expect(ARCADE_2V2_LIFE_PM['ishimi']).toBe(697); // 729 before SIM_VERSION 192
  });
});

describe('Arcade 2v2 life (WP-arcade-2v2-tune)', () => {
  it('leaves a 1v1 life alone and scales a two-hero roster by the per-race table, within sane bounds', () => {
    for (const race of PLAYABLE) {
      const hp = arcadeRaceNumbers(race)[0];
      expect(arcadeLifePm(hp, 1, race)).toBe(hp);
      const pm = ARCADE_2V2_LIFE_PM[race] ?? ARCADE_2V2_LIFE_DEFAULT_PM;
      expect(pm).toBeGreaterThanOrEqual(300);
      expect(pm).toBeLessThanOrEqual(1200);
      const team = Math.floor((hp * pm) / 1000);
      expect(arcadeLifePm(hp, 3, race)).toBe(Math.floor((team * (ARCADE_3V3_LIFE_ADJ_PM[race] ?? 1000)) / 1000));
      expect(arcadeLifePm(hp, 2, race)).toBe(Math.floor((team * ARCADE_2V2_LIFE_SCALE_PM) / 1000));
      expect(arcadeLifePm(hp, 2, race)).toBeGreaterThan(arcadeLifePm(hp, 3, race));
    }
    expect(arcadeLifePm(10000, 3, 'nobody')).toBe(Math.floor((10000 * ARCADE_2V2_LIFE_DEFAULT_PM) / 1000));
    expect(arcadeLifePm(10000, 2, 'nobody')).toBe(
      Math.floor((Math.floor((10000 * ARCADE_2V2_LIFE_DEFAULT_PM) / 1000) * ARCADE_2V2_LIFE_SCALE_PM) / 1000),
    );
    expect(Number.isInteger(ARCADE_2V2_LIFE_SCALE_PM)).toBe(true);
    expect(ARCADE_2V2_LIFE_SCALE_PM).toBeGreaterThanOrEqual(1000);
    expect(ARCADE_2V2_LIFE_SCALE_PM).toBeLessThanOrEqual(1500);
    expect(Object.keys(ARCADE_2V2_LIFE_PM).every((k) => PLAYABLE.includes(k))).toBe(true);
  });
});

describe('Fire Blast falloff numbers (FUN-DESIGN 2.27)', () => {
  it('fadePm: full damage to age 20, -10 pm a tick, floor 450 from age 75', () => {
    const at = (age: number): number => fireBlastFadePm(age);
    expect([0, 1, 20].map(at)).toEqual([1000, 1000, 1000]);
    expect([21, 28, 38, 48, 63, 74].map(at)).toEqual([990, 920, 820, 720, 570, 450 + 10]);
    expect([75, 76, 200].map(at)).toEqual([450, 450, 450]);
  });
  it('alphaPm: 1000 at full damage, 350 at the floor, in between linear and clamped', () => {
    expect(fireBlastAlphaPm(100, 100)).toBe(1000);
    expect(fireBlastAlphaPm(45, 100)).toBe(350);
    expect(fireBlastAlphaPm(10, 100)).toBe(350);
    expect(fireBlastAlphaPm(300, 100)).toBe(1000);
    expect(fireBlastAlphaPm(0, 0)).toBe(1000);
    const mid = fireBlastAlphaPm(72.5, 100);
    expect(mid).toBeGreaterThan(350);
    expect(mid).toBeLessThan(1000);
  });
  it('the Fire Blast slug exists and its box grows to under a character height', () => {
    const def = ALL_ABILITIES.find((d) => d.id === FIRE_BLAST_ABILITY);
    expect(def).toBeDefined();
    expect(((def?.h ?? 0) * CHARACTER_HEIGHT) + 40).toBeLessThan(CHARACTER_HEIGHT);
  });
});

describe('ARCADE_SUPER_PM', () => {
  it('only morblass has a row (750); every other slug defaults to 1000', () => {
    expect(ARCADE_SUPER_PM).toEqual({ morblass: 750 });
    expect([arcadeSuperPm('morblass'), arcadeSuperPm('curomo'), arcadeSuperPm('dummy')]).toEqual([750, 1000, 1000]);
  });
});
