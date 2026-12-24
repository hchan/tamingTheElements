import { describe, expect, it } from 'vitest';
import { CLEANSE_COOLDOWN_TICKS, ELEMENTAL_COOLDOWN_TICKS } from '../data/arcade';
import { MAGIC_SPELLS, MagicSpell } from '../data/arcade-magic';
import { CHARACTERS } from '../data/characters';
import type { Element } from '../data/elements';
import { characterId } from '../data/ids';
import { DEFAULT_SIM_FLAGS } from '../flags';
import { SIM_VERSION } from '../version';
import { now } from './clock';
import { createMatch } from './match';
import { skipIntro } from './systems/arcade/round-testkit';
import { createRenderView, type RenderView } from './view';
import type { SimWorld } from './world';

const heroOf = (element: Element): string => CHARACTERS.find((c) => c.element === element)?.id ?? '';

function duel(hero: string, withMagic: boolean, arcade = true): SimWorld {
  return skipIntro(createMatch({
    simVersion: SIM_VERSION, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: arcade, withMagic }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(hero), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  }));
}

const viewOf = (hero: string, withMagic: boolean): RenderView => createRenderView(duel(hero, withMagic));

describe('view: the Element sweep uses the lock the sim applies', () => {
  const cases: readonly [Element, number, MagicSpell][] = [
    ['fire', 1, MagicSpell.Ember],
    ['water', 2, MagicSpell.Freeze],
    ['earth', 3, MagicSpell.Stoneskin],
    ['air', 4, MagicSpell.Gale],
  ];

  it.each(cases)('%s: the magic lock with magic on, the elemental cooldown with it off', (element, kind, spell) => {
    const hero = heroOf(element);
    expect(viewOf(hero, true).actionBar(0)?.elemental?.cooldownTicks).toBe(MAGIC_SPELLS[spell].lockTicks);
    expect(viewOf(hero, false).actionBar(0)?.elemental?.cooldownTicks).toBe(ELEMENTAL_COOLDOWN_TICKS[kind]);
  });

  it('magicCleanse carries the Cleanse lock and the game clock only with magic on', () => {
    const w = duel('pax', true);
    expect(createRenderView(w).magicCleanse).toEqual({ lockTicks: MAGIC_SPELLS[MagicSpell.Cleanse].lockTicks, gameTick: now(w.state) });
    expect(MAGIC_SPELLS[MagicSpell.Cleanse].lockTicks).toBeLessThan(CLEANSE_COOLDOWN_TICKS);
    expect(viewOf('pax', false).magicCleanse).toBeUndefined();
    expect(createRenderView(duel('pax', true, false)).magicCleanse).toBeUndefined();
  });
});

describe('view: a void hero\'s Element slot is Remove', () => {
  const hero = heroOf('void');

  it('with magic on: name and lock time from the spell data, as the weather kind the sim casts', () => {
    expect(viewOf(hero, true).actionBar(0)?.elemental).toEqual({
      name: 'Remove', kind: 5, cooldownTicks: MAGIC_SPELLS[MagicSpell.Remove].lockTicks, readyTick: 0, activeUntil: 0,
    });
  });

  it('with magic off (and outside Arcade): no slot, as before', () => {
    expect(viewOf(hero, false).actionBar(0)?.elemental).toBeUndefined();
    expect(createRenderView(duel(hero, true, false)).actionBar(0)?.elemental).toBeUndefined();
  });
});
