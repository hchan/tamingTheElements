import { describe, expect, it } from 'vitest';
import {
  ALL_ABILITIES,
  CAPTURE_HEALTH_FRACTION,
  CHARACTERS,
  DEFAULT_DIFFICULTY,
  DEFAULT_SIM_FLAGS,
  SIM_VERSION,
  SNAG_NAME,
  characterId,
  createMatch,
  levelFromXp,
  scaledMaxHealth,
} from '@core/index';
import type { GarrisonEntry } from '@core/index';
import { characterDetails, descriptionLines, elementRelations, findGarrisonEntry } from './character-details';
import { resolveRoute } from '../router';

function entry(characterName: string, experience: number): GarrisonEntry {
  return { id: 'g1', experience, characterName, createdTime: 0, lastModifiedTime: 0 };
}

describe('characterDetails', () => {
  // The garrison battle divides the player side by the difficulty: the screen must show what the hero brings into it.
  it.each([DEFAULT_DIFFICULTY, 1])('shows the health, damage and heal the battle uses at difficulty %f', (difficulty) => {
    const world = createMatch({
      simVersion: SIM_VERSION,
      seed: 1,
      flags: DEFAULT_SIM_FLAGS,
      chapter: 1,
      difficulty,
      p1: [{ character: characterId('fiara'), xp: 12 }],
      p2: [{ character: characterId('rokcore'), xp: 0 }],
    });
    const v = characterDetails(entry('Fiara', 12), 1, difficulty);
    expect(v?.maxHealth).toBe(Math.round(world.state.maxHp[0] ?? 0));
    const stat = (id: string, label: string): number =>
      Number(v?.abilities.find((a) => a.id === id)?.lines.find((l) => l.startsWith(`${label} : `))?.split(' : ')[1]);
    const def = (id: string): { damage?: number; heal?: number } => ALL_ABILITIES.find((a) => a.id === id) ?? {};
    // Fireball leaves the hand at a quarter of its data damage, so its line says that figure in words.
    const upClose = Math.round((def('fireball').damage ?? 0) * 0.25 * (world.state.dmgMult[0] ?? 0));
    expect(v?.abilities.find((a) => a.id === 'fireball')?.lines).toContain(
      `Damage : about ${String(upClose)} up close, more the farther it goes`,
    );
    expect(stat('fire-heal', 'Heal')).toBe(Math.floor((def('fire-heal').heal ?? 0) * (world.state.healMult[0] ?? 0)));
  });

  it('takes the game default difficulty when none is given', () => {
    expect(characterDetails(entry('Fiara', 12), 1)).toEqual(characterDetails(entry('Fiara', 12), 1, DEFAULT_DIFFICULTY));
  });

  it('calls the garrison throw Snag and says when an enemy is taken', () => {
    const snag = characterDetails(entry('Fiara', 0), 2)?.abilities.at(-1);
    expect(snag?.name).toBe(SNAG_NAME);
    const text = snag?.lines.join(' ') ?? '';
    expect(text).toContain(`${String(CAPTURE_HEALTH_FRACTION * 100)}% health or less`);
    expect(text).toContain('win the fight');
    expect(text).not.toMatch(/captu|caputu/i);
  });

  it('scales health by level and lists abilities with descriptions', () => {
    const def = CHARACTERS.find((c) => c.id === 'fiara');
    expect(def?.id).toBe('fiara');
    const v = characterDetails(entry('Fiara', 12), 1, 1);
    expect(v?.level).toBeGreaterThanOrEqual(1);
    expect(v?.level).toBe(levelFromXp(12));
    expect(v?.maxHealth).toBe(scaledMaxHealth(def?.maxHealth ?? 0, levelFromXp(12)));
    expect(v?.element).toBe('fire');
    expect(v?.abilities.length).toBe(def?.abilities.length);
    for (const a of v?.abilities ?? []) {
      expect(a.lines[0]).toMatch(/^Type : /);
      expect(a.lines.some((l) => l.startsWith('Cooldown : '))).toBe(true);
      expect(a.lines.join('')).not.toContain('<');
    }
  });

  it('adds Capture for the player after chapter 1', () => {
    const c1 = characterDetails(entry('Fiara', 0), 1);
    const c2 = characterDetails(entry('Fiara', 0), 2);
    expect(c1?.abilities.some((a) => a.id === 'capture')).toBe(false);
    expect(c2?.abilities.at(-1)?.id).toBe('capture');
  });

  it('returns undefined for an unknown character', () => {
    expect(characterDetails(entry('Nobody', 0), 1)).toBeUndefined();
  });

  it('describes ability damage scaled by level', () => {
    const low = characterDetails(entry('Fiara', 0), 1);
    const high = characterDetails(entry('Fiara', 60), 1);
    expect(low?.abilities.map((a) => a.lines)).not.toEqual(high?.abilities.map((a) => a.lines));
  });
});

describe('elementRelations', () => {
  it('derives strong and weak elements from BEATS', () => {
    expect(elementRelations('water')).toEqual({ strongAgainst: ['fire'], weakAgainst: ['earth'] });
    expect(elementRelations('fire')).toEqual({ strongAgainst: ['air'], weakAgainst: ['water'] });
    expect(elementRelations('void')).toEqual({ strongAgainst: [], weakAgainst: [] });
  });
});

describe('helpers', () => {
  it('finds garrison entries by id', () => {
    const save = { garrison: [entry('Fiara', 0)] };
    expect(findGarrisonEntry(save, 'g1')?.characterName).toBe('Fiara');
    expect(findGarrisonEntry(save, 'zz')).toBeUndefined();
    expect(findGarrisonEntry(save, null)).toBeUndefined();
  });

  it('says how much Steal Health heals when the hero multiplies it', () => {
    const def = ALL_ABILITIES.find((a) => a.id === 'steal-health');
    if (def === undefined) throw new Error('no steal-health');
    const line = (healMultiplier: number): string | undefined =>
      descriptionLines(def, 0, { damageMultiplier: 1, healMultiplier }).find((l) => l.startsWith('Additional info'));
    // The sim heals the damage dealt times the caster's heal multiplier (1 / difficulty, times the level bonus).
    expect(line(1 / DEFAULT_DIFFICULTY)).toBe('Additional info : Will heal you for 1.5 times the damage done');
    expect(line(2)).toBe('Additional info : Will heal you for 2 times the damage done');
    expect(line(1)).toBe('Additional info : Will heal you for the amount of damage done');
  });

  it('splits legacy markup into plain lines', () => {
    const def = {
      id: 'x',
      kind: 'melee',
      sprite: 's',
      maxActive: 1,
      cooldownMs: 1000,
      cooldownTicks: 50,
      damage: 10,
    } as unknown as Parameters<typeof descriptionLines>[0];
    expect(descriptionLines(def, 0)).toEqual(['Type : Melee', 'Damage : 10', 'Cooldown : 1000ms']);
  });
});

describe('character route', () => {
  it('resolves #character_<id> and rejects bad ids', () => {
    expect(resolveRoute('#character_abc-1')).toEqual({ name: 'character', param: 'abc-1' });
    expect(resolveRoute('#character_').name).toBe('main');
    expect(resolveRoute('#character_<x>').name).toBe('main');
    expect(resolveRoute('#character').name).toBe('main');
  });
});
