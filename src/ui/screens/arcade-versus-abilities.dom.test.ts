// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { arcadePickView } from './arcade-versus';
import { ARCADE_SNAG_SLOT } from '@core/menu-index';
import { ABILITY_NAMES, ALL_ABILITIES, CHARACTERS, type CharacterId } from '@core/index';

afterEach(() => {
  document.body.replaceChildren();
});

// Player-facing kind words, written out here on purpose: the test must not borrow them from the code under test.
const KIND: Readonly<Record<string, string>> = {
  range: 'Ranged', omni: 'All round', melee: 'Melee', buff: 'Buff', debuff: 'Debuff', heal: 'Heal', capture: 'Snag',
};
const HEROES = CHARACTERS.filter((c) => c.element !== 'void');

describe('Versus slot card abilities, from the real roster data', () => {
  it.each(HEROES.map((c) => [c.id, c] as const))('%s lists exactly its roster abilities as text', (id, c) => {
    document.body.append(
      arcadePickView({
        races: HEROES.map((h): CharacterId => h.id),
        levels: [{ value: '1', label: 'Level 1' }],
        current: { player: id, enemy: HEROES[0]?.id ?? id, level: '1', size: '1', mode: 'ai' },
        onStart: vi.fn(),
      }),
    );
    const expected = c.abilities.flatMap((aid) => {
      const def = ALL_ABILITIES.find((a) => a.id === aid);
      const name = ABILITY_NAMES.get(aid);
      return def && name ? [`${name} (${KIND[def.kind] ?? '?'})`] : [];
    });
    const slot = document.querySelector('#arcadePick .rosterSlot') as HTMLElement;
    const chips = [...slot.querySelectorAll('.vsAbility')].map((e) => e.textContent.replace(/^\S+\s/, ''));
    expect(chips).toEqual(expected);
    expect(chips.length).toBeGreaterThan(0);
    expect(chips.join(' ')).not.toMatch(/\?\)/);
    expect(document.getElementById('arcadePick')?.textContent ?? '').not.toMatch(/capture|classic|ruleset|arcade/i);
  });

  it("the panel of the focused hero lists that hero's abilities, and follows hover", () => {
    document.body.append(
      arcadePickView({
        races: HEROES.map((h): CharacterId => h.id),
        levels: [{ value: '1', label: 'Level 1' }],
        current: { player: HEROES[0]?.id ?? 'lavax', enemy: HEROES[1]?.id ?? 'lavax', level: '1', size: '1', mode: 'ai' },
        onStart: vi.fn(),
      }),
    );
    const names = (): string[] => [...document.querySelectorAll('.heroPanel .heroAbilities > :not(.heroTrap) .heroAbilityName b')].map((e) => e.textContent);
    const expectedFor = (id: string): string[] =>
      (CHARACTERS.find((c) => c.id === id)?.abilities ?? []).flatMap((aid, slot) => (slot === ARCADE_SNAG_SLOT[id as CharacterId] ? ['Snag'] : (ABILITY_NAMES.get(aid) ?? [])));
    const tiles = [...document.querySelectorAll<HTMLButtonElement>('.heroTile')];
    const current = tiles.find((t) => t.getAttribute('aria-current') === 'true');
    expect(names()).toEqual(expectedFor(current?.dataset['hero'] ?? ''));
    const other = tiles.find((t) => t !== current);
    other?.dispatchEvent(new Event('pointerenter'));
    expect(names().length).toBeGreaterThan(0);
    expect(names()).toEqual(expectedFor(other?.dataset['hero'] ?? ''));
    expect(document.querySelector('.heroPanel')?.textContent ?? '').not.toMatch(/capture|classic|ruleset|arcade/i);
  });

  it('a picked Fiara slot card gives its abilities as text, a tooltip and an accessible name', () => {
    document.body.append(
      arcadePickView({
        races: HEROES.map((h): CharacterId => h.id),
        levels: [{ value: '1', label: 'Level 1' }],
        current: { player: 'fiara', enemy: HEROES[0]?.id ?? 'fiara', level: '1', size: '1', mode: 'ai' },
        onStart: vi.fn(),
      }),
    );
    const slot = [...document.querySelectorAll<HTMLElement>('#arcadePick .rosterSlot')].find((s) => s.textContent.includes('Fiara'));
    expect(slot?.classList.contains('rosterSlot')).toBe(true);
    const chips = [...(slot?.querySelectorAll('.vsAbility') ?? [])].map((e) => e.textContent);
    expect(chips).toHaveLength(2);
    expect(chips[0]).toMatch(/Fire Heal \(Heal\)/);
    expect(chips[1]).toMatch(/Fireball \(Ranged\)/);
    // The accessible name of a button is its visible text, so the chips must sit inside the slot text.
    expect(slot?.textContent).toMatch(/Fire Heal \(Heal\)/);
    expect(slot?.querySelector('.vsAbilities')?.getAttribute('title')).toBe('Abilities: Fire Heal, heal; Fireball, ranged.');
    expect(document.getElementById('arcadePick')?.textContent ?? '').not.toMatch(/capture|classic|ruleset/i);
  });
});
