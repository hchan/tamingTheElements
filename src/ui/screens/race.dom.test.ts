// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { ARCADE_SNAG_SLOT, CHARACTERS, SNAG_DESCRIPTION, SNAG_NAME } from '@core/menu-index';
import { findRace, raceRows, raceScreen } from './race';

afterEach(() => {
  document.body.replaceChildren();
});

describe('findRace', () => {
  it('finds a race by id and returns undefined for null or an unknown slug', () => {
    const first = CHARACTERS[0];
    expect(first?.id).toEqual(expect.any(String));
    expect(findRace(first?.id ?? null)).toBe(first);
    expect(findRace(null)).toBeUndefined();
    expect(findRace('nope')).toBeUndefined();
  });
});

describe('raceRows', () => {
  it('lists element, alignment, health, speed and abilities with the character values', () => {
    for (const ch of CHARACTERS) {
      const rows = new Map(raceRows(ch));
      expect(rows.get('Element')).toBe(ch.element);
      expect(rows.get('Alignment')).toBe(ch.alignment);
      expect(rows.get('Health')).toBe(String(ch.maxHealth));
      expect(rows.get('Speed')).toBe(String(ch.speed));
      expect(rows.get('Abilities')?.split(', ')).toHaveLength(ch.abilities.length);
    }
  });

  it('a Snag hero has the Snag line and the Snag name in its ability list; others have neither', () => {
    const withSnag = CHARACTERS.filter((c) => ARCADE_SNAG_SLOT[c.id] !== undefined);
    const without = CHARACTERS.filter((c) => ARCADE_SNAG_SLOT[c.id] === undefined);
    expect(withSnag.length).toBeGreaterThan(0);
    for (const c of withSnag) {
      const rows = new Map(raceRows(c));
      expect(rows.get(SNAG_NAME)).toBe(SNAG_DESCRIPTION);
      expect(rows.get('Abilities')?.split(', ')[ARCADE_SNAG_SLOT[c.id] as number]).toBe(SNAG_NAME);
    }
    for (const c of without) expect(new Map(raceRows(c)).has(SNAG_NAME)).toBe(false);
  });
});

describe('raceScreen', () => {
  it('shows Unknown race plus Back for an unknown slug', () => {
    const host = document.createElement('div');
    raceScreen('zzz').mount(host);
    expect(host.querySelector('h1')?.textContent).toBe('Unknown race');
    expect(host.querySelector('table')).toBeNull();
    expect(host.querySelector('a')?.getAttribute('href')).toBe('#main');
  });

  it('renders a table row per raceRows entry for a real race and unmount clears it', () => {
    const ch = CHARACTERS[0];
    if (!ch) throw new Error('no characters');
    const host = document.createElement('div');
    const s = raceScreen(ch.id);
    s.mount(host);
    const rows = [...host.querySelectorAll('tr')].map((tr) =>
      [...tr.children].map((td) => td.textContent),
    );
    expect(rows).toEqual(raceRows(ch).map(([k, v]) => [k, v]));
    expect(host.querySelector('h1')?.textContent).not.toBe('Unknown race');
    expect(host.querySelector('table')?.getAttribute('aria-label')).toMatch(/ stats$/);
    const ths = [...host.querySelectorAll('tr > th[scope="row"]')];
    expect(ths).toHaveLength(raceRows(ch).length);
    s.unmount();
    expect(host.children).toHaveLength(0);
  });

  it('the race page and its Back link carry the race element (confirm sound follows it)', () => {
    for (const ch of CHARACTERS) {
      const host = document.createElement('div');
      raceScreen(ch.id).mount(host);
      expect(host.querySelector('.menuPage')?.getAttribute('data-element')).toBe(ch.element);
      expect(host.querySelector('a.menuLink')?.getAttribute('data-element')).toBe(ch.element);
    }
  });

  it('focuses the h1 on mount (tabindex -1) and drops focus on unmount, for a real and an unknown race', () => {
    for (const slug of [CHARACTERS[0]?.id ?? null, 'zzz']) {
      const host = document.createElement('div');
      document.body.append(host);
      const s = raceScreen(slug);
      s.mount(host);
      const h1 = host.querySelector('h1');
      expect(h1?.tabIndex).toBe(-1);
      expect(document.activeElement).toBe(h1);
      s.unmount();
      expect(document.activeElement).toBe(document.body);
    }
  });
});
