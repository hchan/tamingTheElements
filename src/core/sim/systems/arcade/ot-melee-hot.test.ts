import { describe, expect, it } from 'vitest';
import { MELEE_HOT_ENABLED, MELEE_HOT_SLUGS, OT_RIDERS, OtKind } from '../../../data/arcade';
import { ALL_ABILITIES } from '../../../data/abilities-all';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { EventSink } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { STATUS_SLOTS } from '../../state';
import { hasStatus, StatusField, StatusId, statusBase } from '../status';
import type { SimWorld } from '../../world';
import { applyOt, otRiders, riderTable } from './over-time';
import { skipIntro } from './round-testkit';

const ATT = 0;
const VICTIM = 1;
const def = (slug: string): number => ALL_ABILITIES.findIndex((d) => d.id === slug);

function duel(): SimWorld {
  const setup: MatchSetup = {
    simVersion: 75, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withOverTime: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('nykra'), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  };
  return skipIntro(createMatch(setup));
}
const land = (w: SimWorld, slug: string, table: readonly (readonly [number, number])[]): void => {
  otRiders(w, new EventSink(now(w.state)), ATT, VICTIM, def(slug), table, false);
};

describe('melee mending riders (dark, MELEE_HOT_ENABLED)', () => {
  it('the switch is on (SIM_VERSION 166) and the three melee moves are mending rows', () => {
    expect(MELEE_HOT_ENABLED).toBe(true);
    expect(MELEE_HOT_SLUGS).toEqual(['kelp-lash', 'strangling-branches', 'tentacle-lash']);
    for (const slug of MELEE_HOT_SLUGS) expect(OT_RIDERS).toContainEqual({ slug, kind: OtKind.mending });
  });

  it('meleeOn false (the live table) drops exactly the three rows; hot on alone keeps steal-health', () => {
    const live = riderTable(true, true, true, false);
    const withMelee = riderTable(true, true, true, true);
    expect(withMelee.length).toBe(live.length + 3);
    for (const slug of MELEE_HOT_SLUGS) {
      expect(live).not.toContainEqual([def(slug), OtKind.mending]);
      expect(withMelee).toContainEqual([def(slug), OtKind.mending]);
    }
    expect(live).toContainEqual([def('steal-health'), OtKind.mending]);
    expect(riderTable(false, false, true)).toEqual(riderTable(false, false, true, false));
  });

  it('flag on: each of the three moves leaves mending on the attacker, not the victim', () => {
    const on = riderTable(false, false, true, true);
    for (const slug of MELEE_HOT_SLUGS) {
      const w = duel();
      land(w, slug, on);
      expect(hasStatus(w.state, ATT, StatusId.mending)).toBe(true);
      expect(hasStatus(w.state, VICTIM, StatusId.mending)).toBe(false);
    }
  });

  it('flag off: none of the three moves changes any status', () => {
    const off = riderTable(false, false, true, false);
    for (const slug of MELEE_HOT_SLUGS) {
      const w = duel();
      land(w, slug, off);
      expect(hasStatus(w.state, ATT, StatusId.mending)).toBe(false);
    }
  });

  it('a full status block drops the mending silently', () => {
    const w = duel();
    for (let slot = 0; slot < STATUS_SLOTS; slot++) w.state.status[statusBase(ATT, slot) + StatusField.id] = StatusId.burning;
    const before = Array.from(w.state.status);
    land(w, 'kelp-lash', riderTable(false, false, true, true));
    expect(hasStatus(w.state, ATT, StatusId.mending)).toBe(false);
    expect(Array.from(w.state.status)).toEqual(before);
    expect(applyOt(w, new EventSink(now(w.state)), ATT, ATT, OtKind.mending)).toBe(false);
  });
});
