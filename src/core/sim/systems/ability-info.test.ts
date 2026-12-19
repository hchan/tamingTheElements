import { describe, expect, it } from 'vitest';
import { ALL_ABILITIES } from '../../data/abilities-all';
import { ARCADE_SNAG_SLOT, SNAG_ABILITY } from '../../data/arcade';
import { CHARACTERS } from '../../data/characters';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { createMatch } from '../match';
import { countIdx } from '../state';
import { CAPTURE_SLOT, abilitySlot, releaseCount, slotAbility } from './ability-info';

const defIdx = (id: string): number => ALL_ABILITIES.findIndex((d) => d.id === id);

function match(arcade: boolean) {
  const a = [{ character: characterId('treenoc'), xp: 1 }];
  const b = [{ character: characterId('pax'), xp: 1 }];
  return createMatch({ simVersion: 26, seed: 1, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: arcade }, chapter: 1, difficulty: 1, p1: a, p2: b }).state;
}

describe('slotAbility', () => {
  it('returns the character data ability in Classic', () => {
    const s = match(false);
    const c = CHARACTERS.find((x) => x.id === 'treenoc');
    expect(slotAbility(s, 0, 0)).toBe(c?.abilities[0]);
    expect(slotAbility(s, 0, 1)).toBe(c?.abilities[1]);
    expect(slotAbility(s, 0, 5)).toBeUndefined();
  });

  it('puts Snag on the listed slot in Arcade', () => {
    expect(ARCADE_SNAG_SLOT['treenoc']).toBe(0);
    expect(slotAbility(match(true), 0, 0)).toBe(SNAG_ABILITY);
    // The other slot keeps the character data.
    expect(slotAbility(match(true), 0, 1)).toBe(CHARACTERS.find((x) => x.id === 'treenoc')?.abilities[1]);
  });

  it('replaces a different data ability with Snag for curomo (slot 1) in Arcade only', () => {
    const c = CHARACTERS.find((x) => x.id === 'curomo');
    expect(ARCADE_SNAG_SLOT['curomo']).toBe(1);
    expect(c?.abilities[1]).not.toBe(SNAG_ABILITY);
    const mk = (arcade: boolean) => createMatch({ simVersion: 26, seed: 1, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: arcade }, chapter: 1, difficulty: 1, p1: [{ character: characterId('curomo'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }] }).state;
    expect(slotAbility(mk(true), 0, 1)).toBe(SNAG_ABILITY);
    expect(slotAbility(mk(true), 0, 0)).toBe(c?.abilities[0]);
    expect(slotAbility(mk(false), 0, 1)).toBe(c?.abilities[1]);
  });

  it('leaves heroes without a snag slot alone in Arcade', () => {
    const s = match(true);
    const c = CHARACTERS.find((x) => x.id === 'pax');
    expect(slotAbility(s, 1, 0)).toBe(c?.abilities[0]);
  });
});

describe('abilitySlot', () => {
  it('finds each own ability in its slot and -1 for foreign abilities', () => {
    const s = match(false);
    const c = CHARACTERS.find((x) => x.id === 'treenoc');
    expect(abilitySlot(s, 0, defIdx(c?.abilities[0] ?? ''))).toBe(0);
    expect(abilitySlot(s, 0, defIdx(c?.abilities[1] ?? ''))).toBe(1);
    const other = CHARACTERS.find((x) => x.id === 'pax')?.abilities[0] ?? '';
    expect(c?.abilities).not.toContain(other);
    expect(abilitySlot(s, 0, defIdx(other))).toBe(-1);
  });

  it('capture is slot 2 for team 0 only', () => {
    const s = match(false);
    const cap = defIdx('capture');
    expect(cap).toBeGreaterThanOrEqual(0);
    expect(abilitySlot(s, 0, cap)).toBe(CAPTURE_SLOT);
    expect(abilitySlot(s, 1, cap)).toBe(-1);
  });

  it('is -1 for an out-of-range ability index', () => {
    expect(abilitySlot(match(false), 0, 99999)).toBe(-1);
  });
});

describe('releaseCount', () => {
  it('decrements the holder active count for that ability slot', () => {
    const s = match(false);
    const c = CHARACTERS.find((x) => x.id === 'treenoc');
    s.abil[countIdx(0, 1)] = 3;
    releaseCount(s, 0, defIdx(c?.abilities[1] ?? ''));
    expect(s.abil[countIdx(0, 1)]).toBe(2);
    expect(s.abil[countIdx(0, 0)]).toBe(0);
  });

  it('does nothing when the holder lacks the ability', () => {
    const s = match(false);
    const other = CHARACTERS.find((x) => x.id === 'pax')?.abilities[0] ?? '';
    const before = Array.from(s.abil);
    releaseCount(s, 0, defIdx(other));
    expect(Array.from(s.abil)).toEqual(before);
  });
});
