// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { helpScreen } from './help';
import { heroMoves } from './help-moves';

afterEach(() => {
  document.body.replaceChildren();
});

describe('Help Moves panel (DOM)', () => {
  it('lists every playable hero with its ability names, collapsed, with no forbidden words', () => {
    const root = document.createElement('div');
    document.body.append(root);
    helpScreen().mount(root);
    const panel = root.querySelector('section.helpMoves');
    expect(panel?.getAttribute('aria-labelledby')).toBe('helpMovesHeading');
    expect(panel?.querySelector('details')?.open).toBe(false);
    const heroes = heroMoves();
    expect(heroes.length).toBeGreaterThanOrEqual(14);
    const items = [...(panel?.querySelectorAll<HTMLElement>('details.helpHero') ?? [])];
    expect(items.map((d) => d.dataset['hero'])).toEqual(heroes.map((h) => h.id));
    for (const h of heroes) {
      expect(h.moves.length).toBeGreaterThan(0);
      const text = panel?.querySelector(`details[data-hero="${h.id}"]`)?.textContent ?? '';
      for (const m of h.moves) expect(text).toContain(m.name);
      expect(panel?.querySelector(`details[data-hero="${h.id}"] summary`)).not.toBeNull();
    }
    expect(panel?.textContent ?? '').not.toMatch(/classic|arcade|ruleset|capture/i);
    expect(root.querySelector('button[data-target="helpMovesHeading"]')).not.toBeNull();
  });
});
