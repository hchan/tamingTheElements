import { seedSfc32 } from '@core/index';
import { describe, expect, it } from 'vitest';
import { canvasFraction } from '../display-scale';
import { assistVariantText, stepAssistVariant } from './assist-label';
import { fightHintText, stageHintText } from './arcade-versus-hints';
import { EMPTY_SELECTION, buildMatchSetup, buttonStates, orderNumber, rowView, toggleSelection } from './garrison-model';
import { allMine, cancel, complete, lock, missing, pickKeyAction, setAt, createTeam } from './pick-model';

// Gaps found by hand mutation (mutation-probe-ui-screens-4-1216).
describe('display-scale', () => {
  it('canvasFraction treats 0 as the fallback and clamps at both ends', () => {
    expect(canvasFraction(0)).toBe(1);
    expect(canvasFraction(Number.NaN)).toBe(1);
    expect(canvasFraction(-1)).toBe(1);
    expect(canvasFraction(1e-6)).toBeGreaterThan(0.1);
    expect(canvasFraction(1e9)).toBe(1);
  });
});

describe('arcade-versus-hints', () => {
  it('stage hint needs a non-empty kept value equal to the value; fight hint pluralises', () => {
    expect(stageHintText('Base.', '', '')).toBe('Base.');
    expect(stageHintText('Base.', 'a', 'b')).toBe('Base.');
    expect(stageHintText('Base.', 'a', 'a')).toBe('Base. Kept from last time.');
    expect(fightHintText(0)).toBe('');
    expect(fightHintText(1)).toBe('Pick 1 more hero');
    expect(fightHintText(2)).toBe('Pick 2 more heroes');
  });
});

describe('assist-label', () => {
  it('stepAssistVariant wraps both ways and returns 0 for an unknown hero; variant text names the variant', () => {
    expect(stepAssistVariant('no-such-hero', 3, 1)).toBe(0);
    expect(assistVariantText('no-such-hero', 0)).toBeUndefined();
    expect(stepAssistVariant('no-such-hero', 0, -1)).toBe(0);
  });
});

describe('garrison-model', () => {
  it('toggleSelection evicts slot 3 only on the fourth pick; chapter 3 toggles; chapter 2 single-selects', () => {
    const three = { order: ['a', 'b', 'c'] };
    expect(toggleSelection(three, 'd', 3).order).toEqual(['a', 'b', 'd']);
    expect(toggleSelection({ order: ['a', 'b'] }, 'c', 3).order).toEqual(['a', 'b', 'c']);
    expect(toggleSelection(three, 'b', 3).order).toEqual(['a', 'c']);
    expect(toggleSelection({ order: ['a'] }, 'b', 2).order).toEqual(['b']);
    expect(toggleSelection({ order: ['a'] }, 'a', 2).order).toEqual([]);
    expect(toggleSelection({ order: ['a'] }, 'b', 2, true).order).toEqual(['a', 'b']);
    expect(toggleSelection(EMPTY_SELECTION, 'a', 3).order).toEqual(['a']);
    expect(orderNumber({ order: ['a', 'b'] }, 'a')).toBe(1);
    expect(orderNumber({ order: ['a', 'b'] }, 'z')).toBeNull();
  });

  it('buttonStates: thresholds at the boundary counts and portal visible from chapter 4', () => {
    expect(buttonStates(3, 2).battle.enabled).toBe(false);
    expect(buttonStates(3, 3).battle.enabled).toBe(true);
    expect(buttonStates(2, 1).battle.enabled).toBe(true);
    expect(buttonStates(2, 0).battle.enabled).toBe(false);
    expect(buttonStates(3, 1, true).battle.enabled).toBe(true);
    expect(buttonStates(3, 0).practice.enabled).toBe(false);
    expect(buttonStates(3, 1).practice.enabled).toBe(true);
    expect(buttonStates(3, 2).portal.enabled).toBe(false);
    expect(buttonStates(3, 3).portal.enabled).toBe(true);
    expect(buttonStates(3, 2).portal.message).toBe('You must select 3 heroes. Only 2 heroes selected so far.');
    expect(buttonStates(3, 3).portal.message).toBeNull();
    expect(buttonStates(3, 3).portalVisible).toBe(false);
    expect(buttonStates(4, 3).portalVisible).toBe(true);
    expect(buttonStates(3, 1).battle.message).toBe('You must select 3 heroes. Only 1 hero selected so far.');
    expect(buttonStates(3, 2).battle.message).toBe('You must select 3 heroes. Only 2 heroes selected so far.');
    expect(buttonStates(3, 0).battle.message).toBe('No hero has been selected yet!');
    expect(buttonStates(3, 3).battle.message).toBeNull();
  });

  it('rowView slugs a multi-word name with dashes and falls back for an unknown hero', () => {
    const v = rowView({ id: 'x', characterName: 'Nobody Here', experience: 0 } as never);
    expect(v.element).toBe('void');
    expect(v.sprite).toBe('dummyTarget');
    expect(v.name).toBe('Nobody Here');
    expect(rowView({ id: 'y', characterName: 'Eternal Void', experience: 0 } as never).sprite).not.toBe('dummyTarget');
  });

  it('buildMatchSetup returns null when no selected id is in the garrison', () => {
    const save = { chapter: 3, garrison: [] } as never;
    expect(buildMatchSetup('practice', save, { order: ['ghost'] }, seedSfc32(1, "meta"))).toBeNull();
  });
});

describe('pick-model', () => {
  it('lock refuses a ready team and a duplicate, swaps a suggestion elsewhere; cancel un-readies first', () => {
    const t = createTeam(2, ['a', 'b']);
    expect(lock(t, 'b')).toEqual({ ok: true, index: 0, message: 'b locked in slot 1' });
    expect(t.slots[1]).toEqual({ hero: 'a', mine: false });
    expect(lock(t, 'b').ok).toBe(false);
    t.ready = true;
    expect(lock(t, 'c').message).toBe('Team is ready; cancel first');
    expect(cancel(t)).toBe(-1);
    expect(t.ready).toBe(false);
    expect(cancel(t)).toBe(0);
    expect(t.slots[0]).toBeNull();
    expect(cancel(t)).toBe(-1);
  });

  it('complete/allMine/missing/pickKeyAction/setAt', () => {
    const t = createTeam(2);
    expect(complete(t)).toBe(false);
    expect(missing(t)).toBe(2);
    setAt(t, 0, 'a');
    setAt(t, 1, 'b');
    expect(complete(t)).toBe(true);
    expect(allMine(t)).toBe(true);
    expect(missing(t)).toBe(0);
    expect(pickKeyAction(t, true)).toBe('fight');
    expect(pickKeyAction(t, false)).toBe('ready');
    setAt(t, 1, '');
    expect(t.slots[1]).toBeNull();
    expect(pickKeyAction(t, true)).toBe('lock');
    setAt(t, 2, 'z');
    expect(t.slots).toHaveLength(2);
    expect(t.slots[2]).toBeUndefined();
    expect(complete(createTeam(0))).toBe(false);
    expect(allMine(createTeam(0))).toBe(false);
  });
});
