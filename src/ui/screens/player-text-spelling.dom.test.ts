/**
 * Players must not read the old game's spelling mistakes (idea hero-text-spelling-1229). Every text is read through what draws it:
 * the hero page (`raceScreen`), the hero panel (`heroProfile`) and the garrison hero details (`characterDetails`).
 */
import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '@core/menu-index';
import { characterDetails } from './character-details';
import { heroProfile } from './hero-info';
import { raceScreen } from './race';

const MISTAKES =
  /inPria|guardions|now rule Pria|millennium,|born in molten\.|sleep or rest|Tho their|sons from|have been more frequently|guardians to|unbalance|Addtional|Project grows|increases amount|decreases amount|when opponent|reduces opponent|caputu| {2}/i;

/** The hero page's text, one string per element that holds text of its own. */
function pageTexts(id: string): string[] {
  const host = document.createElement('div');
  const screen = raceScreen(id);
  screen.mount(host);
  const out = [...host.querySelectorAll('*')].filter((n) => n.children.length === 0).map((n) => n.textContent);
  screen.unmount();
  return out;
}

const garrison = (id: string) => characterDetails({ id: 'g1', characterName: id, experience: 1 }, 5, 1);

function everyText(id: (typeof CHARACTERS)[number]['id']): string[] {
  const details = garrison(id);
  const profile = heroProfile(id);
  return [
    ...pageTexts(id),
    details?.description ?? '',
    ...(details?.abilities.flatMap((a) => [a.name, ...a.lines]) ?? []),
    profile.blurb,
    ...profile.abilities.flatMap((a) => [a.name, a.description]),
  ];
}

const page = (id: string): string => pageTexts(id).join('\n');
const lines = (id: string, ability: string): readonly string[] => garrison(id)?.abilities.find((a) => a.id === ability)?.lines ?? [];

describe('player-facing hero and ability text', () => {
  it.each(CHARACTERS.map((c) => [c.id as string, c.id] as const))('%s reads without the old mistakes', (_name, id) => {
    const texts = everyText(id);
    expect(garrison(id)).toBeDefined();
    expect(texts.length).toBeGreaterThan(5);
    expect(texts.filter((t) => MISTAKES.test(t))).toEqual([]);
  });

  it('says the corrected hero sentences on the hero page', () => {
    expect(page('curomo')).toContain('but have done so more frequently since the imbalance');
    expect(page('cyclonius')).toContain('born as sons of the Air Titan. They are determined');
    expect(page('echo')).toContain('Though their life spans are short');
    expect(page('ishimi')).toContain('One of the newer races in Pria.');
    expect(page('lavax')).toContain('A race born in molten lava.');
    expect(page('morblass')).toContain('guardians of the oceans in Pria');
    expect(page('pax')).toContain('They were once guardians of this planet');
    expect(page('pax')).toContain('over the millennia, their desire is now to rule Pria');
    expect(page('treenoc')).toContain('when the imbalance first unfolded');
    expect(page('wispera')).toContain('neither sleep nor rest');
  });

  it('labels and words the ability details correctly', () => {
    expect(lines('fiara', 'fireball')).toContain(
      'Additional info : Projectile grows in width and increases the amount of damage done over distance',
    );
    expect(lines('wispera', 'sonar-blast')).toContain(
      'Additional info : Projectile grows in width but decreases the amount of damage done over distance',
    );
    expect(lines('echo', 'hurricane')).toContain(
      'Additional info : Melee attack that moves with the player and inflicts damage when the opponent is inside the hurricane',
    );
    expect(lines('morblass', 'ice-blast')).toContain("Additional info : Inflicts damage and reduces the opponent's speed");
  });
});
