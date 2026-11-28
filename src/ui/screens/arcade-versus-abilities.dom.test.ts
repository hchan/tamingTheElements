// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { arcadePickView } from './arcade-versus';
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
});
