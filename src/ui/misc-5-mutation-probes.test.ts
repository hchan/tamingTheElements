// Mutation probes (misc 5): pins for small pure src/ui helpers that no earlier probe file imports. Node-only, no DOM.
import { describe, expect, it } from 'vitest';
import { ARCADE_SNAG_SLOT, CHARACTERS, SIZE_ONE, SNAG_NAME, getCharacter } from '@core/menu-index';
import type { CharacterId } from '@core/menu-index';
import { DEFAULT_BINDINGS } from '../game/platform/input/bindings';
import { spawnEmber, stepEmbers } from './screens/portal-fx';
import type { Ember } from './screens/portal-fx';
import { ELEMENT_ORDER, heroesByElement, heroesPerElement, lifeSpreadHint, sizeWord } from './screens/hero-info';
import { damageFactor, multText, wheelArrows } from './screens/guide-data';
import { quoteText } from './screens/win-quotes-locale';
import { lessonsFor, promptFor, SNAG_LESSON } from './screens/ability-lessons';
import { elementRelations } from './screens/character-details';
import { raceRows, findRace } from './screens/race';
import { SNAG_WORDS } from '../game/platform/cleanse-info';

const ids = CHARACTERS.map((c) => c.id);
const ofElement = (el: string): CharacterId[] => ids.filter((i) => getCharacter(i).element === el);

describe('portal-fx embers', () => {
  it('stepEmbers moves, ages and drops expired embers', () => {
    const a: Ember = { x: 10, y: 50, vx: 1, vy: -2, life: 0, maxLife: 5, size: 3 };
    const b: Ember = { x: 0, y: 0, vx: 0, vy: 0, life: 4, maxLife: 5, size: 3 };
    const out = stepEmbers([a, b], () => 0.5);
    expect(out).toEqual([{ x: 11, y: 48, vx: 1, vy: -2, life: 1, maxLife: 5, size: 3 }]);
    expect(stepEmbers([{ x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 5, size: 1 }], () => 1)[0]?.x).toBe(0.75);
  });
  it('spawnEmber maps each rng draw to its field', () => {
    const seq = [0.25, 0.6, 0.5, 0.5, 0.25];
    let i = 0;
    const e = spawnEmber(100, 40, () => seq[i++] ?? 0);
    expect(e.vx).toBeCloseTo(0.12, 9);
    expect({ ...e, vx: 0 }).toEqual({ x: 25, y: 40, vx: 0, vy: -1.8, life: 0, maxLife: 35, size: 3 });
  });
});

describe('hero-info helpers', () => {
  it('heroesPerElement is the largest element group, at least 3', () => {
    expect(heroesPerElement([])).toBe(3);
    const four = ofElement('fire').slice(0, 4);
    const sorted = [...ofElement('fire'), ...ofElement('air')];
    expect(heroesPerElement(sorted)).toBe(Math.max(3, ofElement('fire').length, ofElement('air').length));
    if (four.length === 4) expect(heroesPerElement(four)).toBe(4);
  });
  it('heroesByElement orders by ELEMENT_ORDER, stable within a row', () => {
    const input = [...ofElement('earth'), ...ofElement('fire'), ...ofElement('air'), ...ofElement('water')];
    const out = heroesByElement(input);
    const els = out.map((id) => ELEMENT_ORDER.indexOf(getCharacter(id).element));
    expect(els).toEqual([...els].sort((a, b) => a - b));
    expect(out.filter((id) => getCharacter(id).element === 'fire')).toEqual(ofElement('fire'));
    expect(out).toHaveLength(input.length);
  });
  it('sizeWord divides by SIZE_ONE', () => {
    expect(sizeWord(SIZE_ONE)).toBe('1x');
    expect(sizeWord(SIZE_ONE * 1.5)).toBe('1.5x');
    expect(sizeWord(SIZE_ONE * 0.5)).toBe('0.5x');
  });
  it('lifeSpreadHint cuts at the terciles', () => {
    const roster = [10, 20, 30, 40, 50, 60];
    expect(lifeSpreadHint(60, roster)).toBe('high');
    expect(lifeSpreadHint(50, roster)).toBe('high');
    expect(lifeSpreadHint(40, roster)).toBe('average');
    expect(lifeSpreadHint(30, roster)).toBe('average');
    expect(lifeSpreadHint(20, roster)).toBe('low');
    expect(lifeSpreadHint(10, roster)).toBe('low');
    expect(lifeSpreadHint(99, [5, 5, 5])).toBe('average');
    expect(lifeSpreadHint(100, [1, 100])).toBe("average");
    expect(lifeSpreadHint(1, [1, 100])).toBe("average");
  });
});

describe('guide-data', () => {
  it('multText trims to two decimals', () => {
    expect(multText(1.254)).toBe('x1.25');
    expect(multText(1.5)).toBe('x1.5');
    expect(multText(1)).toBe('x1');
    expect(multText(0.756)).toBe('x0.76');
  });
  it('wheelArrows pair an advantage with its reverse factor', () => {
    const arrows = wheelArrows();
    expect(arrows.length).toBeGreaterThan(0);
    for (const a of arrows) {
      expect(a.mult).toBe(damageFactor(a.from, a.to));
      expect(a.back).toBe(damageFactor(a.to, a.from));
      expect(a.mult).toBeGreaterThan(1);
      expect(a.back).toBeLessThan(1);
    }
  });
});

describe('win-quotes-locale quoteText', () => {
  it('falls back to English then empty', () => {
    expect(quoteText('loss.0')).toBe('The ground is cold. Rise, or stay.');
    expect(quoteText('loss.1', 'xx')).toBe('Not enough. Not yet.');
    expect(quoteText('nope.9')).toBe('');
    expect(quoteText('nope.9', 'xx')).toBe('');
    expect(quoteText('toString')).toBe('');
    expect(quoteText('loss.2', 'constructor')).toBe('The elements are patient. Be patient too.');
  });
});

describe('ability-lessons', () => {
  it('promptFor shows key then pad button, unbound when missing', () => {
    const p0 = promptFor(0, DEFAULT_BINDINGS, {});
    const p1 = promptFor(1, DEFAULT_BINDINGS, {});
    expect(p0).toMatch(/^.+ \/ .+$/);
    expect(p0).not.toBe(p1);
    expect(promptFor(0, { ...DEFAULT_BINDINGS, slot1: [] }, {})).toMatch(/^unbound \/ /);
    expect(promptFor(1, { ...DEFAULT_BINDINGS, slot2: [] }, {})).toMatch(/^unbound \/ /);
  });
  it('lessonsFor puts the Snag lesson on the snag slot only', () => {
    for (const id of ids) {
      const l = lessonsFor(id);
      expect(l).toHaveLength(getCharacter(id).abilities.length);
      const snags = l.filter((x) => x === SNAG_LESSON).length;
      expect(snags).toBeLessThanOrEqual(1);
    }
  });
});

describe('character-details and race', () => {
  it('elementRelations lists who it beats and who beats it', () => {
    const r = elementRelations('fire');
    expect(r.strongAgainst.length + r.weakAgainst.length).toBeGreaterThan(0);
    for (const e of r.weakAgainst) expect(elementRelations(e).strongAgainst).toContain('fire');
    for (const e of r.strongAgainst) expect(elementRelations(e).weakAgainst).toContain('fire');
  });
  it("raceRows marks the Snag slot", () => {
    const hero = CHARACTERS.find((c) => ARCADE_SNAG_SLOT[c.id] !== undefined);
    if (!hero) throw new Error("no snag hero");
    const slot = ARCADE_SNAG_SLOT[hero.id] ?? -1;
    const rows = raceRows(hero);
    expect(rows).toHaveLength(6);
    expect(rows[4]?.[1].split(", ")[slot]).toBe(SNAG_NAME);
    expect(rows[5]).toEqual([SNAG_NAME, SNAG_WORDS]);
    const plain = CHARACTERS.find((c) => ARCADE_SNAG_SLOT[c.id] === undefined);
    if (plain) expect(raceRows(plain)).toHaveLength(5);
    expect(lessonsFor(hero.id)[slot]).toBe(SNAG_LESSON);
  });
  it('raceRows and findRace', () => {
    expect(findRace(null)).toBeUndefined();
    expect(findRace('no-such-hero')).toBeUndefined();
    const c = CHARACTERS[0];
    if (!c) throw new Error("no heroes");
    expect(findRace(c.id)).toBe(c);
    const rows = raceRows(c);
    expect(rows.slice(0, 4)).toEqual([
      ['Element', c.element],
      ['Alignment', c.alignment],
      ['Health', String(c.maxHealth)],
      ['Speed', String(c.speed)],
    ]);
    expect(rows[4]?.[0]).toBe('Abilities');
  });
});
