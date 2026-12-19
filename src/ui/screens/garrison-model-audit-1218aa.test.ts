import { describe, expect, it } from 'vitest';
import { CHARACTERS, seedSfc32 } from '@core/index';
import { buildMatchSetup, buttonStates, displayOrder, orderNumber, rowView, toggleSelection } from './garrison-model';

const g = (id: string, characterName: string, experience: number) => ({ id, characterName, experience, createdTime: 0, lastModifiedTime: 0 });

describe('garrison-model audit 1218aa', () => {
  it('toggleSelection chapter boundary, tester flag and eviction keep slots 1-2', () => {
    expect(toggleSelection({ order: ['a'] }, 'b', 2).order).toEqual(['b']);
    expect(toggleSelection({ order: ['a'] }, 'b', 3).order).toEqual(['a', 'b']);
    expect(toggleSelection({ order: ['a'] }, 'b', 2, true).order).toEqual(['a', 'b']);
    expect(toggleSelection({ order: ['a', 'b'] }, 'c', 3).order).toEqual(['a', 'b', 'c']);
    expect(toggleSelection({ order: ['a', 'b', 'c'] }, 'd', 3).order).toEqual(['a', 'b', 'd']);
    expect(toggleSelection({ order: ['a', 'b'] }, 'a', 3).order).toEqual(['b']);
    expect(orderNumber({ order: ['a', 'b'] }, 'a')).toBe(1);
    expect(orderNumber({ order: ['a'] }, 'z')).toBeNull();
  });

  it('buttonStates thresholds and messages', () => {
    expect(buttonStates(2, 0).battle).toEqual({ enabled: false, message: 'No hero has been selected yet!' });
    expect(buttonStates(3, 0).battle.message).toBe('No hero has been selected yet!');
    expect(buttonStates(3, 1).battle.message).toBe('You must select 3 heroes. Only 1 hero selected so far.');
    expect(buttonStates(3, 2).battle.enabled).toBe(false);
    expect(buttonStates(1, 0).practice).toEqual({ enabled: false, message: 'No hero has been selected yet!' });
    expect(buttonStates(1, 1).practice).toEqual({ enabled: true, message: null });
    expect(buttonStates(4, 3).portal).toEqual({ enabled: true, message: null });
    expect(buttonStates(4, 2).portal.message).toBe('You must select 3 heroes. Only 2 heroes selected so far.');
    expect(buttonStates(5, 0).portalVisible).toBe(true);
    expect(buttonStates(4, 0).portalVisible).toBe(true);
    expect(buttonStates(4, 1).battle.enabled).toBe(false);
  });

  it('rowView slugs multi-word names and falls back for unknown heroes', () => {
    expect(rowView(g('9', 'Nobody Here', 1))).toMatchObject({ id: '9', name: 'Nobody Here', xp: 1, element: 'void', sprite: 'dummyTarget' });
    const dashed = CHARACTERS.find((c) => c.id.includes('-'));
    expect(dashed).toBeDefined();
    const nm = (dashed?.id ?? '').split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    expect(rowView(g('8', nm, 1)).sprite).toBe(dashed?.sprite);
  });

  it('displayOrder keeps several Dummies last in sorted order', () => {
    const gar = [g('d1', 'Dummy', 99), g('1', 'Pax', 1), g('d2', 'Dummy', 50), g('2', 'Echo', 5)];
    expect(displayOrder({ garrisonSortOrder: 1, garrison: gar }).map((x) => x.id)).toEqual(['2', '1', 'd1', 'd2']);
  });

  it('buildMatchSetup gates by mode and skips unknown ids', () => {
    const save = { chapter: 4, garrison: [g('a', 'Fiara', 5), g('b', 'Echo', 7)] };
    const meta = () => seedSfc32(3, 'meta');
    expect(buildMatchSetup('portal', save, { order: ['a', 'b'] }, meta())).toBeNull();
    expect(buildMatchSetup('practice', save, { order: [] }, meta())).toBeNull();
    expect(buildMatchSetup('practice', save, { order: ['zz'] }, meta())).toBeNull();
    const p = buildMatchSetup('practice', save, { order: ['zz', 'b'] }, meta());
    expect(p?.mode).toBe('practice');
    expect(p?.heroes.map((h) => h.id)).toEqual(['b']);
    expect(buildMatchSetup('battle', { chapter: 2, garrison: save.garrison }, { order: ['a'] }, meta())?.mode).toBe('battle');
    expect(buildMatchSetup('battle', { chapter: 2, garrison: save.garrison }, { order: ['a'] }, meta(), true)?.opponents).toHaveLength(1);
    expect(buildMatchSetup('battle', { chapter: 3, garrison: save.garrison }, { order: ['a'] }, meta(), true)?.heroes).toHaveLength(1);
    expect(buildMatchSetup('battle', { chapter: 3, garrison: save.garrison }, { order: ['a'] }, meta())).toBeNull();
  });
});
