import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '@core/index';
import { ELEMENT_IDLE_DEFAULTS, IDLE_LOOKS } from './idle-look';

/**
 * Roster idle coverage (idea idle-element-auras): every playable hero (24 of them: 12 legacy races plus the 12 roster-24
 * heroes) needs its own IDLE_LOOKS row, or an entry here saying it deliberately stands on its element default.
 * Adding a hero without either fails the first test; giving an exempt hero a row fails the second (remove the exemption).
 */
const NOT_PLAYABLE = new Set(['dummyTarget', 'eternalVoid']);
/** Heroes that deliberately use the element default (none: all 24 have rows). */
const ELEMENT_DEFAULT_EXEMPT = new Set<string>();

/** Pure check for the exemption set: returns one message per stale or inconsistent exemption (empty = fine). */
function exemptProblems(
  exempt: ReadonlySet<string>,
  heroes: readonly { sprite: string; element: string }[],
  rows: Readonly<Record<string, unknown>>,
  defaults: Readonly<Record<string, { element: string }>>,
): string[] {
  const elements = new Map(heroes.map((c) => [c.sprite, c.element]));
  const out: string[] = [];
  for (const s of exempt) {
    const el = elements.get(s);
    if (el === undefined) out.push(`stale exemption ${s}`);
    else if (s in rows) out.push(`${s} has a row now; remove the exemption`);
    else if (defaults[el]?.element !== el) out.push(`${s} has no element default for ${el}`);
  }
  return out;
}

const playable = CHARACTERS.filter((c) => !NOT_PLAYABLE.has(c.sprite));

describe('roster idle coverage', () => {
  it('there are 24 playable heroes', () => {
    expect(playable).toHaveLength(24);
  });
  it('every playable hero has an idle row or a documented element-default exemption', () => {
    for (const c of playable) {
      expect(c.sprite in IDLE_LOOKS || ELEMENT_DEFAULT_EXEMPT.has(c.sprite), `${c.sprite} has no idle look row`).toBe(true);
    }
  });
  it('an exempt hero stands on a real element default and has no row (else drop the exemption)', () => {
    expect(exemptProblems(ELEMENT_DEFAULT_EXEMPT, playable, IDLE_LOOKS, ELEMENT_IDLE_DEFAULTS)).toEqual([]);
  });
  it('exemptProblems flags stale exemptions (fake set and rows)', () => {
    const heroes = [{ sprite: 'a', element: 'fire' }, { sprite: 'b', element: 'water' }];
    const defaults = { fire: { element: 'fire' }, water: { element: 'water' } };
    expect(exemptProblems(new Set(['a']), heroes, {}, defaults)).toEqual([]);
    expect(exemptProblems(new Set(['ghost']), heroes, {}, defaults)).toEqual(['stale exemption ghost']);
    expect(exemptProblems(new Set(['b']), heroes, { b: {} }, defaults)).toEqual(['b has a row now; remove the exemption']);
    expect(exemptProblems(new Set(['a']), heroes, {}, { water: { element: 'water' } })).toEqual(['a has no element default for fire']);
  });
  it('no two same-element heroes share signature and motif', () => {
    const seen = new Map<string, string>();
    for (const c of playable) {
      const row = IDLE_LOOKS[c.sprite];
      if (!row) continue;
      const key = `${c.element}/${row.signature}/${row.motif}`;
      expect(seen.get(key), `${c.sprite} duplicates ${seen.get(key) ?? '?'}`).toBeUndefined();
      seen.set(key, c.sprite);
    }
  });
});
