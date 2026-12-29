import { describe, expect, it } from 'vitest';
import { ABILITY_NAMES, CHARACTER_TEXT, SIGNATURE_TRAP_TEXT, RUN_AWAY_NAME, RUN_TOWARDS_NAME, RUN_AWAY_DESCRIPTION, RUN_TOWARDS_DESCRIPTION, SNAG_NAME, FIRE_BLAST_NAME } from './text-ids';
import { CHARACTERS } from './characters';
import { abilityId, characterId } from './ids';
import { RUN_BOOST_COOLDOWN_TICKS, RUN_BOOST_TICKS } from './arcade';
import { DEFAULT_SIM_FLAGS } from '../flags';

describe('CHARACTER_TEXT', () => {
  it('has a non-empty name and description for every roster character', () => {
    for (const c of CHARACTERS) {
      const t = CHARACTER_TEXT.get(c.id);
      expect(t, c.id).toBeDefined();
      expect(t?.name.trim().length, c.id).toBeGreaterThan(0);
      expect(t?.description.trim().length, c.id).toBeGreaterThan(0);
    }
  });

  it('has no entries for characters outside the roster', () => {
    const ids = new Set(CHARACTERS.map((c) => c.id));
    for (const id of CHARACTER_TEXT.keys()) expect(ids.has(id), id).toBe(true);
  });

  it('name is the capitalised slug (spaces for dashes)', () => {
    for (const [id, t] of CHARACTER_TEXT) expect(t.name.toLowerCase().replace(/ /g, '-'), id).toBe(id);
  });

  it('lookup of an unknown id is undefined', () => {
    expect(CHARACTER_TEXT.get(characterId('nobody'))).toBeUndefined();
  });
});

describe('ABILITY_NAMES', () => {
  it('has only non-empty names', () => {
    expect(ABILITY_NAMES.size).toBeGreaterThan(20);
    for (const [id, n] of ABILITY_NAMES) expect(n.trim().length, id).toBeGreaterThan(0);
  });

  it('knows core abilities by id', () => {
    expect(ABILITY_NAMES.get(abilityId('fireball'))).toBe('Fireball');
    expect(ABILITY_NAMES.get(abilityId('fire-blast'))).toBe(FIRE_BLAST_NAME);
    expect(ABILITY_NAMES.get(abilityId('no-such-ability'))).toBeUndefined();
  });
});

describe('signature trap and run text', () => {
  it('every signature trap key is a known character with a non-empty name and effect', () => {
    for (const [hero, t] of Object.entries(SIGNATURE_TRAP_TEXT)) {
      expect(CHARACTER_TEXT.has(characterId(hero)), hero).toBe(true);
      expect(t.name.length, hero).toBeGreaterThan(0);
      expect(t.effect.length, hero).toBeGreaterThan(0);
    }
  });

  it('signature trap names are unique', () => {
    const names = Object.values(SIGNATURE_TRAP_TEXT).map((t) => t.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('run and snag strings are distinct and non-empty', () => {
    const all = [RUN_AWAY_NAME, RUN_TOWARDS_NAME, RUN_AWAY_DESCRIPTION, RUN_TOWARDS_DESCRIPTION, SNAG_NAME];
    for (const s of all) expect(s.length).toBeGreaterThan(0);
    expect(new Set(all).size).toBe(all.length);
  });

  it('run tooltips give the times of the run the default flags play, and say a Super stun cannot be broken', () => {
    expect([DEFAULT_SIM_FLAGS.experimentalRunBoost, DEFAULT_SIM_FLAGS.experimentalRunStunBreak]).toEqual([true, true]);
    for (const t of [RUN_AWAY_DESCRIPTION, RUN_TOWARDS_DESCRIPTION]) {
      expect(t).toContain(`for ${String(RUN_BOOST_TICKS / 50)} s`);
      expect(t).toContain(`Ready ${String(RUN_BOOST_COOLDOWN_TICKS / 50)} s after it ends.`);
      expect(t).toContain("break free, but not from a Super's stun.");
      expect(t).toContain('A stun mid-run spends it.');
    }
  });

  it('player-facing trap and run text avoids banned words', () => {
    const texts = [...Object.values(SIGNATURE_TRAP_TEXT).flatMap((t) => [t.name, t.effect]), RUN_AWAY_DESCRIPTION, RUN_TOWARDS_DESCRIPTION];
    for (const t of texts) expect(t).not.toMatch(/\b(Classic|Arcade|ruleset)\b/i);
  });
});
