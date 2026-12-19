import { describe, expect, it } from 'vitest';
import { MAGIC_SPELLS, MagicSpell } from '../../core/data/arcade-magic';
import { elementalSpell } from '../../core/sim/magic-read';
import { orbX, orbsWord, ORB_GAP } from './magic-orbs-view';
import { CLEANSE_ORBS, elementalOrbs, magicSeen, needsOrbsNote } from './magic-orbs';
import { bar, arc } from './action-bar-testkit';
import { buildSlots, DEFAULT_KEY_LABELS } from './action-bar';

describe('action bar dims what the pool cannot pay', () => {
  const el = { name: 'Ember', kind: 1, readyTick: 0, cooldownTicks: 100, activeUntil: 0 };
  const pick = (magic: number | undefined, kind: string) =>
    buildSlots(bar({ elemental: el }), DEFAULT_KEY_LABELS, arc(magic === undefined ? {} : { magic })).find((s) => s.kind === kind);
  it('1 orb: Cleanse ready, Element dimmed with a Needs note', () => {
    expect(pick(1000, 'cleanse')?.disabled).toBe(false);
    expect(pick(1000, 'elemental')).toMatchObject({ disabled: true, note: 'Needs 2 orbs' });
  });
  it('0 orbs dims Cleanse; flag off (no magic field) dims nothing', () => {
    expect(pick(0, 'cleanse')).toMatchObject({ disabled: true, note: 'Needs 1 orb' });
    expect(pick(undefined, 'cleanse')?.disabled).toBe(false);
    expect(pick(undefined, 'elemental')?.disabled).toBe(false);
    expect(pick(2000, 'elemental')?.disabled).toBe(false);
  });
});

describe('magic orbs wiring', () => {
  it('orb costs mirror the core spell table', () => {
    expect(CLEANSE_ORBS * 1000).toBe(MAGIC_SPELLS[MagicSpell.Cleanse].cost);
    for (let kind = 0; kind <= 5; kind++) expect(elementalOrbs(kind) * 1000, String(kind)).toBe(MAGIC_SPELLS[elementalSpell(kind)].cost);
  });
  it('needs note only when the pool cannot pay', () => {
    expect(needsOrbsNote(2, 1999)).toBe('Needs 2 orbs');
    expect(needsOrbsNote(2, 2000)).toBeUndefined();
    expect(needsOrbsNote(1, 0)).toBe('Needs 1 orb');
  });
  it('flag off (magic stays 0,0) is never shown; once seen it latches', () => {
    expect(magicSeen(false, [0, 0])).toBe(false);
    expect(magicSeen(false, [0, 5])).toBe(true);
    expect(magicSeen(true, [0, 0])).toBe(true);
  });
  it('orbs grow away from each bar end and have a count word', () => {
    expect(orbX(0, 1) - orbX(0, 0)).toBe(ORB_GAP);
    expect(orbX(1, 0) - orbX(1, 1)).toBe(ORB_GAP);
    expect(orbsWord(1)).toBe('1 orb');
    expect(orbsWord(3)).toBe('3 orbs');
  });
});
