import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '@core/index';
import { ELEMENT_IDLE_DEFAULTS, IDLE_LOOKS } from './idle-look';

/**
 * Roster idle coverage (idea idle-element-auras): every playable hero (24 of them: 12 legacy races plus the 12 roster-24
 * heroes) needs its own IDLE_LOOKS row, or an entry here saying it deliberately stands on its element default.
 * Adding a hero without either fails the first test; giving an exempt hero a row fails the second (remove the exemption).
 */
const NOT_PLAYABLE = new Set(['dummyTarget', 'eternalVoid']);
/** Roster-24 heroes that use the element default until their per-hero look is designed (ideas/brainstorm/roster24-idle-looks.md). */
const ELEMENT_DEFAULT_EXEMPT = new Set([
  'kindrel', 'nykra', 'quarrak', 'hyalia', 'brazgor', 'glimmaw', 'durrok', 'zephra', 'ouroth', 'abyssor', 'vortigal', 'umbrel',
]);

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
    const elements = new Map(playable.map((c) => [c.sprite, c.element]));
    for (const s of ELEMENT_DEFAULT_EXEMPT) {
      const el = elements.get(s);
      expect(el, `stale exemption ${s}`).toBeDefined();
      expect(s in IDLE_LOOKS, `${s} has a row now; remove the exemption`).toBe(false);
      expect(ELEMENT_IDLE_DEFAULTS[el as keyof typeof ELEMENT_IDLE_DEFAULTS].element).toBe(el);
    }
  });
});
