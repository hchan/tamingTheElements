import { describe, expect, it } from 'vitest';
import { ABILITY_NAMES, CHARACTER_TEXT, SIGNATURE_TRAP_TEXT, RUN_AWAY_NAME, RUN_TOWARDS_NAME, TRAP_NAMES, TRAP_DESCRIPTIONS } from './text-ids';
import { CHARACTERS } from './characters';
import { abilityId, characterId } from './ids';

describe('text ids exact structure (1218bh)', () => {
  it('character text covers the roster one-to-one', () => {
    expect(CHARACTER_TEXT.size).toBe(CHARACTERS.length);
    expect([...CHARACTER_TEXT.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))).toEqual(CHARACTERS.map((c) => c.id).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
  });

  it('well-known character text is exact', () => {
    expect(CHARACTER_TEXT.get(characterId('fiara'))?.name).toBe('Fiara');
    expect(CHARACTER_TEXT.get(characterId('treenoc'))?.name).toBe('Treenoc');
  });

  it('ability names are trimmed and well-known ones are exact', () => {
    for (const [id, n] of ABILITY_NAMES) expect(n, id).toBe(n.trim());
    expect(ABILITY_NAMES.get(abilityId('adrenaline'))).toBe('Adrenaline');
    expect(ABILITY_NAMES.get(abilityId('chaos-bolt'))).toBe('Chaos Bolt');
  });

  it('signature trap, run and trap-table text are exact', () => {
    expect(Object.keys(SIGNATURE_TRAP_TEXT).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))).toEqual(['curomo', 'cyclonius', 'echo', 'fiara', 'ishimi', 'lavax', 'morblass', 'pax', 'rokcore', 'sindarosa', 'treenoc', 'wispera']);
    expect(SIGNATURE_TRAP_TEXT.pax?.name).toBe('Grave Tusks');
    expect([RUN_AWAY_NAME, RUN_TOWARDS_NAME]).toEqual(['Run Away', 'Run Towards']);
    expect(TRAP_NAMES[0]).toBe('');
    expect(TRAP_DESCRIPTIONS.length).toBe(TRAP_NAMES.length);
  });
});
