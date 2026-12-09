import { describe, expect, it, vi } from 'vitest';
import type { CharacterId } from '@core/index';
import { TOUR_ENDING_ID, tourVictoryView } from './tour';

const heroes = (['sindarosa', 'rokcore', 'lavax'] as CharacterId[]).map((id) => ({ id, name: `Hero ${id}` }));

describe('tourVictoryView', () => {
  it('uses the ending page id', () => {
    const page = tourVictoryView({ heroes, lines: [], onAgain: () => {} });
    expect(page.id).toBe(TOUR_ENDING_ID);
  });
  it('renders one team list item per hero, named', () => {
    const page = tourVictoryView({ heroes, lines: ['a', 'b'], onAgain: () => {} });
    const items = page.querySelectorAll('ul.tourVictoryTeam > li');
    expect(items).toHaveLength(heroes.length);
    expect([...items].map((li) => li.querySelector('b')?.textContent)).toEqual(heroes.map((h) => h.name));
  });
  it('renders no items for an empty team and fires onAgain', () => {
    const onAgain = vi.fn();
    const page = tourVictoryView({ heroes: [], lines: [], onAgain });
    expect(page.querySelectorAll('.tourVictoryTeam li')).toHaveLength(0);
    page.querySelector<HTMLButtonElement>('button')?.click();
    expect(onAgain).toHaveBeenCalledOnce();
  });
});
