import { describe, expect, it } from 'vitest';
import { ABILITIES_A, ALL_ABILITIES, CHARACTERS, FIRE_BLAST_FALLOFF, HERO_STYLE, getCharacter, sizeOfSlug } from '@core/menu-index';
import type { CharacterId } from '@core/menu-index';
import { TRAP_NAMES } from '@core/menu-index';
import { SIGNATURE_TRAP_TEXT } from '@core/menu-index';
import { enabledSignatureHeroes } from './guide-data';
import { DEFAULT_BINDINGS, actionKeyLabel, codeLabel, setBindings } from '../../game/platform/input/bindings';
import { SLOT_KEYS, TRAP_KEY, TRAP_KEY_P2, ELEMENT_ORDER, elementTrapInfo, HERO_COLUMNS, describeAbilityLine, heroProfile, heroStyle, heroesByElement, lifeSpreadHint, sizeWord } from './hero-info';

const PLAYABLE = CHARACTERS.slice(0, 14).filter((c) => ELEMENT_ORDER.includes(c.element)).map((c) => c.id);
const FORBIDDEN = /classic|arcade|ruleset|capture/i;

describe('hero card keys', () => {
  it('names the keys the player bound, not the defaults', () => {
    setBindings({ ...DEFAULT_BINDINGS, slot1: ['KeyJ'], slot2: ['Digit2', 'KeyK'], trap: ['KeyP'] });
    try {
      const p = heroProfile('sindarosa' as CharacterId);
      expect(p.abilities.map((a) => a.key)).toEqual(['J', 'K']);
      expect(p.trap?.key).toBe('P');
      expect(elementTrapInfo('water')?.key).toBe('P');
    } finally {
      setBindings(DEFAULT_BINDINGS);
    }
  });
});

describe('heroesByElement', () => {
  it('groups the playable heroes three per element in water, air, fire, earth order', () => {
    const order = heroesByElement(PLAYABLE);
    expect(order).toHaveLength(PLAYABLE.length);
    expect(PLAYABLE.length).toBe(ELEMENT_ORDER.length * HERO_COLUMNS);
    ELEMENT_ORDER.forEach((el, row) => {
      for (let c = 0; c < HERO_COLUMNS; c++) {
        expect(getCharacter(order[row * HERO_COLUMNS + c] as CharacterId).element).toBe(el);
      }
    });
  });

  it('keeps the input order within an element', () => {
    const rev = [...PLAYABLE].reverse();
    const order = heroesByElement(rev);
    expect(order.filter((id) => getCharacter(id).element === 'fire')).toEqual(rev.filter((id) => getCharacter(id).element === 'fire'));
  });
});

describe('heroProfile', () => {
  it('has a name, element, sprite, stats from the data and at least one ability for every playable hero', () => {
    for (const id of PLAYABLE) {
      const p = heroProfile(id);
      const ch = getCharacter(id);
      expect(p.name, id).toMatch(/^[A-Z][a-z]+/);
      expect(p.element).toBe(ch.element);
      expect(p.sprite).toBe(ch.sprite);
      expect(p.stats).toContainEqual(['Life', String(ch.maxHealth)]);
      expect(heroProfile(id, 123).stats).toContainEqual(['Life', '123']);
      expect(p.stats).toContainEqual(['Speed', String(ch.speed)]);
      expect(p.stats).toContainEqual(['Size', sizeWord(sizeOfSlug(id))]);
      expect(p.abilities.length).toBe(ch.abilities.length);
    }
  });

  it('words the size stat as a multiplier from the size data', () => {
    expect(sizeWord(100)).toBe('1x');
    expect(sizeWord(150)).toBe('1.5x');
    expect(sizeWord(60)).toBe('0.6x');
    expect(heroProfile('rokcore' as CharacterId).stats).toContainEqual(['Size', '2x']);
  });

  it('gives each ability a name, a key and a one-line description with its cooldown, and no retired words', () => {
    for (const id of PLAYABLE) {
      const p = heroProfile(id);
      expect(p.abilities.map((a) => a.key)).toEqual(['Space', 'Enter'].slice(0, p.abilities.length));
      for (const a of p.abilities) {
        expect(a.name.length).toBeGreaterThan(0);
        expect(a.description).toMatch(/\.$/);
        expect(a.description).not.toMatch(/\n/);
        expect(`${a.name} ${a.kind} ${a.description} ${p.blurb}`).not.toMatch(FORBIDDEN);
      }
    }
  });

  it('shows the data numbers: damage and cooldown come from the ability definitions', () => {
    const defs = ALL_ABILITIES;
    for (const id of PLAYABLE) {
      const ch = getCharacter(id);
      const p = heroProfile(id);
      ch.abilities.forEach((aid, i) => {
        const def = defs.find((d) => d.id === aid);
        const a = p.abilities[i];
        if (!def || !a || def.kind === 'capture' || a.kind === 'Snag') return;
        expect(a.description).toContain(`Cooldown ${String(Math.round(def.cooldownMs / 100) / 10)} s.`);
      });
    }
  });

  it('reads cooldownMs as milliseconds: 600 ms is 0.6 s', () => {
    const base = ALL_ABILITIES.find((d) => d.kind === 'range');
    if (!base) throw new Error('no range ability');
    expect(describeAbilityLine({ ...base, cooldownMs: 600 })).toContain('Cooldown 0.6 s.');
  });

  it('replaces the capture ability with the Snag text', () => {
    const snagKinds = PLAYABLE.flatMap((id) => heroProfile(id).abilities.filter((a) => a.kind === 'Snag'));
    expect(snagKinds.length).toBeGreaterThan(0);
    for (const a of snagKinds) expect(a.name).toBe('Snag');
  });
});

describe('describeAbilityLine', () => {
  it('states damage for a ranged ability', () => {
    const def = ABILITIES_A.find((d) => d.kind === 'range' && (d.damage ?? 0) > 0);
    expect(def?.kind).toBe('range');
    if (def) expect(describeAbilityLine(def)).toContain(`${String(def.damage)} damage`);
  });
});

describe('fire blast falloff text', () => {
  it('shows on Sindarosa\'s Fire Blast only, and uses no forbidden words', () => {
    const abilities = heroProfile('sindarosa' as CharacterId).abilities;
    expect(abilities[0]?.description).toContain(FIRE_BLAST_FALLOFF);
    expect(abilities[1]?.description).not.toContain(FIRE_BLAST_FALLOFF);
    expect(FIRE_BLAST_FALLOFF).not.toMatch(FORBIDDEN);
  });
});

describe('heroStyle', () => {
  it('reads HERO_STYLE for every styled hero (one source)', () => {
    for (const id of Object.keys(HERO_STYLE) as CharacterId[]) expect(heroStyle(id)).toBe(HERO_STYLE[id]);
  });
});

describe('lifeSpreadHint edges', () => {
  const roster = [10, 20, 30, 40, 50, 60]; // lower cut 30, upper cut 50
  it('a roster under three reads average', () => {
    expect(lifeSpreadHint(5, [])).toBe('average');
    expect(lifeSpreadHint(100, [10])).toBe('average');
    expect(lifeSpreadHint(100, [10, 20])).toBe('average');
  });
  it('all-equal values read average', () => {
    expect(lifeSpreadHint(7, [7, 7, 7, 7])).toBe('average');
  });
  it('a value between the terciles reads average', () => {
    expect(lifeSpreadHint(30, roster)).toBe('average');
    expect(lifeSpreadHint(40, roster)).toBe('average');
    expect(lifeSpreadHint(49, roster)).toBe('average');
  });
  it('exactly the upper cut reads high', () => {
    expect(lifeSpreadHint(50, roster)).toBe('high');
    expect(lifeSpreadHint(60, roster)).toBe('high');
  });
  it('below the lower cut reads low', () => {
    expect(lifeSpreadHint(29, roster)).toBe('low');
    expect(lifeSpreadHint(10, roster)).toBe('low');
  });
});

describe('element trap on the hero profile', () => {
  const NAME_BY_ELEMENT: Record<string, string> = { fire: 'Fire Bomb', water: 'Puddle', earth: 'Spike', air: 'Gust' };
  for (const [element, name] of Object.entries(NAME_BY_ELEMENT)) {
    it(`${element} heroes show ${name} on key 3, apart from the abilities`, () => {
      const found = PLAYABLE.find((h) => getCharacter(h).element === element && !enabledSignatureHeroes().includes(h));
      if (found === undefined) { // every playable hero of this element has a live signature trap: check the element trap itself
        expect(elementTrapInfo(element)?.name).toBe(name);
        return;
      }
      const id = found;
      const p = heroProfile(id);
      expect(p.trap?.name).toBe(name);
      expect(TRAP_NAMES).toContain(name);
      expect(p.trap?.key).toBe('3');
      expect(p.trap?.description.length).toBeGreaterThan(10);
      expect(p.abilities.some((a) => a.name === name)).toBe(false);
      expect(`${String(p.trap?.name)} ${String(p.trap?.description)}`).not.toMatch(FORBIDDEN);
    });
  }

  it('fiara shows her live signature trap, Ember Flutter, with its effect', () => {
    const p = heroProfile('fiara' as CharacterId);
    expect(p.trap?.name).toBe('Ember Flutter');
    expect(p.trap?.description).toBe(SIGNATURE_TRAP_TEXT.fiara?.effect);
    expect(p.trap?.key).toBe('3');
    expect(`${String(p.trap?.name)} ${String(p.trap?.description)}`).not.toMatch(FORBIDDEN);
  });

  it('heroes without a live signature trap keep their element trap', () => {
    const live = enabledSignatureHeroes();
    for (const id of PLAYABLE) {
      if (live.includes(id)) continue;
      const el = getCharacter(id).element;
      expect(heroProfile(id).trap?.name).toBe(elementTrapInfo(el)?.name);
    }
    for (const id of ['pax', 'curomo', 'ishimi']) {
      if (live.includes(id)) continue;
      expect(heroProfile(id as CharacterId).trap?.name).toBe(elementTrapInfo(getCharacter(id as CharacterId).element)?.name);
    }
  });

  it('fire plants the Ember Moth when summons are on', () => {
    expect(elementTrapInfo('fire', true)?.name).toBe('Ember Moth');
    expect(elementTrapInfo('none')).toBeUndefined();
  });
});

describe('hero info keys come from the default bindings', () => {
  it('slot and trap keys equal the binding-derived labels and today\'s literals', () => {
    expect(SLOT_KEYS[0]).toEqual([codeLabel(DEFAULT_BINDINGS.slot1[1] ?? ''), 'U']);
    expect(SLOT_KEYS[1]).toEqual([codeLabel(DEFAULT_BINDINGS.slot2[1] ?? ''), 'O']);
    expect(SLOT_KEYS).toEqual([['Space', 'U'], ['Enter', 'O']]);
    expect(TRAP_KEY).toBe(actionKeyLabel(DEFAULT_BINDINGS, 'trap'));
    expect([TRAP_KEY, TRAP_KEY_P2]).toEqual(['3', 'M']);
    const p = heroProfile(PLAYABLE[0] as CharacterId);
    expect(p.trap?.key).toBe(TRAP_KEY);
    expect(p.trap?.keyP2).toBe('M');
    expect(p.abilities.map((a) => [a.key, a.keyP2])).toEqual(SLOT_KEYS.slice(0, p.abilities.length));
  });
});
