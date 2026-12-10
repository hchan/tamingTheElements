import { describe, expect, it, vi } from 'vitest';
import { ALL_ABILITIES } from '../../../data/abilities-all';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { createMatch, type MatchSetup } from '../../match';
import { step } from '../../step';
import { hasStatus, StatusId } from '../status';
import type { SimWorld } from '../../world';
import { ABILITY_DEFS, spawnBulletId } from '../projectile';
import { skipIntro } from './round-testkit';

// Both rider switches ON for this file only: RIDER_TABLE in over-time.ts is resolved at import from these constants.
// eslint-disable-next-line no-restricted-syntax -- vi.mock's importOriginal factory must be async; test-only, not sim code
vi.mock('../../../data/arcade', async (orig) => ({ ...(await orig<typeof import('../../../data/arcade')>()), BLEED_ENABLED: true, STATIC_ENABLED: true }));

const VICTIM = 1;
const idx = (slug: string): number => ALL_ABILITIES.findIndex((d) => d.id === slug);

/** Real match, a real projectile spawned on top of the victim, one real step: the hit goes through projectileSystem -> applyArcadeHit -> otRiders. */
function shot(attacker: string, slug: string): SimWorld {
  const setup: MatchSetup = {
    simVersion: 75, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withOverTime: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(attacker), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  };
  const w = skipIntro(createMatch(setup));
  w.state.x[0] = 300; w.state.y[0] = 300; w.state.x[1] = 310; w.state.y[1] = 300;
  const d = idx(slug);
  const def = ABILITY_DEFS[d];
  if (def === undefined) throw new Error(slug);
  expect(spawnBulletId(w, 0, d, def, 2)).toBeGreaterThanOrEqual(0);
  const hp = w.state.hp[VICTIM] ?? 0;
  step(w, [0, 0]);
  expect(w.state.hp[VICTIM]).toBeLessThan(hp);
  return w;
}

describe('over-time riders wired through the real projectile hit path (flags on)', () => {
  it('a Rokcore rock-pellet hit applies bleed', () => {
    expect(hasStatus(shot('rokcore', 'rock-pellet').state, VICTIM, StatusId.bleed)).toBe(true);
  });
  it('a Zephra static-mote hit applies static', () => {
    expect(hasStatus(shot('zephra', 'static-mote').state, VICTIM, StatusId.static)).toBe(true);
  });
  it('a rock-pellet hit does not apply static, a static-mote hit does not apply bleed', () => {
    expect(hasStatus(shot('rokcore', 'rock-pellet').state, VICTIM, StatusId.static)).toBe(false);
    const w = shot('zephra', 'static-mote');
    expect(hasStatus(w.state, VICTIM, StatusId.bleed)).toBe(false);
  });
});
