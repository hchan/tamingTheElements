import { describe, expect, it } from 'vitest';
import { CHARACTERS, RELEASED_ROSTER24, characterId, type CharacterId } from '@core/index';
import { ARCADE_RACES, isReleasedHero, DEFAULT_PICK, arcadeRacesFor, roster24On, flagFallbackWarnings, isCompletePick, parsePick, partner2For, partnerFor } from './arcade-pick';

describe('roster24 gate', () => {
  it('only the dev flag turns it on', () => {
    expect(roster24On('')).toBe(false);
    expect(roster24On('?ff=other')).toBe(false);
    expect(roster24On('?ff=roster24')).toBe(true);
    expect(roster24On('?ff=a, roster24')).toBe(true);
  });
  it('without the flag the pickers list only the released heroes; the flag adds the appended ones', () => {
    expect(ARCADE_RACES).toEqual(CHARACTERS.filter((c) => c.element !== 'void' && isReleasedHero(c.id)).map((c) => c.id));
    expect(ARCADE_RACES).toHaveLength(12 + RELEASED_ROSTER24.size);
    expect(arcadeRacesFor('')).toEqual(ARCADE_RACES);
    expect(arcadeRacesFor('?ff=roster24').length).toBeGreaterThanOrEqual(ARCADE_RACES.length);
  });
});

describe('the 24-hero roster is the default (no flag)', () => {
  it('a plain page lists all 24 playable heroes: 12 legacy plus 12 appended, no void, no flag read', () => {
    expect(ARCADE_RACES).toHaveLength(24);
    expect(arcadeRacesFor('')).toEqual(ARCADE_RACES);
    expect(arcadeRacesFor('?ff=roster24')).toEqual(ARCADE_RACES);
    expect(CHARACTERS.filter((c) => c.element !== 'void' && !ARCADE_RACES.includes(c.id))).toEqual([]);
    for (const id of RELEASED_ROSTER24) expect(ARCADE_RACES).toContain(id);
  });
});

const PAX = 'pax' as CharacterId;
const CUROMO = 'curomo' as CharacterId;

describe('tag-team partner choice', () => {
  it('a partner is never the lead, for every lead and every raw value (valid, same-as-lead, junk, missing)', () => {
    for (const lead of ARCADE_RACES) {
      for (const raw of [undefined, '', 'nonsense', lead, ...ARCADE_RACES]) {
        const p = partnerFor(lead, raw);
        expect(p).not.toBe(lead);
        expect(ARCADE_RACES).toContain(p);
      }
    }
  });

  it('honours a valid distinct pick, else falls back to Pax, and to another race when the lead is Pax', () => {
    expect(partnerFor(DEFAULT_PICK.player, 'fiara')).toBe('fiara');
    expect(partnerFor(DEFAULT_PICK.player, 'junk')).toBe(PAX);
    expect(partnerFor(PAX, 'junk')).not.toBe(PAX);
    expect(partnerFor(PAX, 'pax')).not.toBe(PAX);
  });

  it('the third race is distinct from the lead and the partner, defaulting to Curomo', () => {
    for (const lead of ARCADE_RACES) {
      for (const partner of ARCADE_RACES.filter((r) => r !== lead)) {
        for (const raw of [undefined, 'junk', lead, partner]) {
          const third = partner2For(lead, partner, raw);
          expect(third).not.toBe(lead);
          expect(third).not.toBe(partner);
        }
      }
    }
    expect(partner2For(DEFAULT_PICK.player, PAX, undefined)).toBe(CUROMO);
    expect(partner2For(CUROMO, PAX, undefined)).not.toBe(CUROMO);
  });
});

describe('parsePick stage', () => {
  it('keeps a known stage and drops blank or unknown ones (random)', () => {
    expect(parsePick({ player: 'sindarosa', enemy: 'rokcore', level: 'normal', stage: 'water' }).stage).toBe('water');
    expect(parsePick({ player: 'sindarosa', enemy: 'rokcore', level: 'normal', stage: '' })).not.toHaveProperty('stage');
    expect(parsePick({ player: 'sindarosa', enemy: 'rokcore', level: 'normal', stage: 'lava' })).not.toHaveProperty('stage');
  });
});

describe('parsePick', () => {
  it('unknown races and levels fall back to the defaults and the result is a plain 1v1', () => {
    const p = parsePick({ player: 'zzz', enemy: 'void-thing', level: 'impossible' });
    expect(p).toEqual(DEFAULT_PICK);
    expect(p).not.toHaveProperty('partner');
  });

  it('a 3v3 form yields three distinct races on the team', () => {
    const p = parsePick({ player: 'sindarosa', enemy: 'fiara', level: 'hard', size: '3', partner: 'sindarosa', partner2: 'sindarosa' });
    expect(p.level).toBe('hard');
    expect(new Set([p.player, p.partner, p.partner2]).size).toBe(3);
  });

  it('a 2v2 form carries a partner but no third hero', () => {
    const p = parsePick({ player: 'sindarosa', enemy: 'fiara', level: 'easy', size: '2', partner: 'pax' });
    expect(p.partner).toBe(PAX);
    expect(p.partner2).toBeUndefined();
  });

  it('local two-player gives Player 2 a bench of the matching size with distinct heroes', () => {
    const one = parsePick({ player: 'sindarosa', enemy: 'fiara', level: 'normal', mode: 'local' });
    expect(one.local).toBe(true);
    expect(one.enemyBench).toEqual([]);
    const three = parsePick({ player: 'sindarosa', enemy: 'fiara', level: 'normal', mode: 'local', size: '3', enemyPartner: 'fiara', enemyPartner2: 'fiara' });
    expect(three.enemyBench).toHaveLength(2);
    expect(new Set([three.enemy, ...(three.enemyBench ?? [])]).size).toBe(3);
  });

  it('ignores a size that is not 2 or 3', () => {
    const p = parsePick({ player: 'pax', enemy: 'fiara', level: 'normal', size: '9', partner: 'curomo' });
    expect(p).not.toHaveProperty('partner');
  });
});

describe('isCompletePick', () => {
  it('is false when any hero field is empty, true when all are set or left out', () => {
    expect(isCompletePick({ player: 'fiara', enemy: 'rokcore', level: 'easy' })).toBe(true);
    expect(isCompletePick({ player: 'fiara', enemy: 'rokcore', partner: '', partner2: 'lavax', level: 'easy' })).toBe(false);
    expect(isCompletePick({ player: '', enemy: 'rokcore', level: 'easy' })).toBe(false);
  });
});

describe('flagFallbackWarnings (qa-r28)', () => {
  it('warns for a story-only or unknown ?hero= / ?foe= and names the fallback', () => {
    const w = flagFallbackWarnings('eternal-void', 'nonsense');
    expect(w).toHaveLength(2);
    expect(w[0]).toContain('?hero=eternal-void');
    expect(w[0]).toContain(DEFAULT_PICK.player);
    expect(w[1]).toContain('?foe=nonsense');
  });
  it('allows ?foe=eternal-void in dev builds only', () => {
    expect(flagFallbackWarnings(null, 'eternal-void', true)).toEqual([]);
    expect(flagFallbackWarnings(null, 'eternal-void')).toHaveLength(1);
    expect(flagFallbackWarnings('eternal-void', null, true)).toHaveLength(1);
  });
  it('is silent for playable races and absent flags', () => {
    expect(flagFallbackWarnings('pax', 'fiara')).toEqual([]);
    expect(flagFallbackWarnings(null, null)).toEqual([]);
  });
});

describe('a saved pick holding a hidden roster24 id (roster24 WP-0b)', () => {
  // All 12 roster24 heroes are released (umbrel last), so no hero is hidden any more: an unknown saved id stands in for a hidden one.
  const hidden = [...CHARACTERS.filter((c) => !isReleasedHero(c.id) && c.element !== 'void').map((c) => c.id), characterId('not-a-hero')];
  it('every roster24 hero is released: the hidden list holds only the unknown stand-in', () => {
    expect(RELEASED_ROSTER24.size).toBe(12);
    expect(hidden).toEqual([characterId('not-a-hero')]);
  });
  it.each(hidden)('parsePick falls back to released heroes for %s in every slot', (id) => {
    const p = parsePick({ player: id, enemy: id, level: 'normal', size: '3', partner: id, partner2: id, mode: 'local', enemyPartner: id, enemyPartner2: id });
    const all = [p.player, p.enemy, p.partner, p.partner2, ...(p.enemyBench ?? [])].filter((h): h is CharacterId => h !== undefined);
    expect(all).toHaveLength(6);
    for (const h of all) expect(isReleasedHero(h), `${id} -> ${h}`).toBe(true);
    expect(p.player).toBe(DEFAULT_PICK.player);
    expect(p.enemy).toBe(DEFAULT_PICK.enemy);
  });
  it('the picker never lists a hidden hero and the flag-fallback warns', () => {
    for (const id of hidden) {
      expect(ARCADE_RACES).not.toContain(id);
      expect(flagFallbackWarnings(id, id)).toHaveLength(2);
    }
  });
});

describe('parsePick assist fields', () => {
  it('reads the assist chip form values (assistLead, assistPartner)', () => {
    const pick = parsePick({ assistLead: '1', assistPartner: '0', size: '2', player: 'pax', enemy: 'pax', level: 'normal' });
    expect(pick.assist).toEqual([1, 0]);
  });
});
