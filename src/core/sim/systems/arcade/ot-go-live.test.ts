import { describe, expect, it } from 'vitest';
import { BLEED_ENABLED, MELEE_HOT_ENABLED, MELEE_HOT_SLUGS, OT_SPECS, OtKind, STATIC_ENABLED } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { EventSink } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { hasStatus, StatusId } from '../status';
import type { SimWorld } from '../../world';
import { ALL_ABILITIES } from '../../../data/abilities-all';
import { applyArcadeHit } from './hit';
import { skipIntro } from './round-testkit';

const def = (slug: string): number => ALL_ABILITIES.findIndex((d) => d.id === slug);

function duel(att: string): SimWorld {
  const setup: MatchSetup = {
    simVersion: 166, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withOverTime: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(att), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  };
  const w = skipIntro(createMatch(setup));
  w.state.x[0] = 300; w.state.y[0] = 300; w.state.dir[0] = 0;
  w.state.x[1] = 450; w.state.y[1] = 300; w.state.dir[1] = 4;
  return w;
}
const hit = (w: SimWorld, slug: string): void => {
  applyArcadeHit(w, new EventSink(now(w.state)), 0, 0, 1, 10, def(slug), 0);
};

describe('hot-dot F1 go-live (SIM_VERSION 166)', () => {
  it('bleed and melee mending are live, static went live at SIM_VERSION 170, bleed caps at 2 stacks', () => {
    expect(BLEED_ENABLED).toBe(true);
    expect(MELEE_HOT_ENABLED).toBe(true);
    expect(STATIC_ENABLED).toBe(true);
    expect(OT_SPECS[OtKind.bleed]?.maxStacks).toBe(2);
  });

  it('a landed rock-pellet bleeds its victim through the real hit path', () => {
    const w = duel('rokcore');
    hit(w, 'rock-pellet');
    expect(hasStatus(w.state, 1, StatusId.bleed)).toBe(true);
  });

  it('a landed melee mending move mends its attacker', () => {
    for (const slug of MELEE_HOT_SLUGS) {
      const w = duel('nykra');
      hit(w, slug);
      expect(hasStatus(w.state, 0, StatusId.mending)).toBe(true);
    }
  });
});
