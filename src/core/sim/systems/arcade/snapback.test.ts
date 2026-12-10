import { describe, expect, it } from 'vitest';
import { SNAPBACK_COST, SNAPBACK_RECOVERY_TICKS } from '../../../data/arcade-snapback';
import { METER_MAX } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { EventSink } from '../../events';
import { hash } from '../../hash';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, ArcadeE, ArcadeT, EntityFlag, TEAM_STRIDE, TeamField } from '../../state';
import type { SimWorld } from '../../world';
import { skipIntro } from './round-testkit';
import { forceSnapback } from './snapback';
import { isFree } from './stun';

/** Team 0 (attacker, entity 0) vs team 1: Pax (2, active) and Curomo (3, bench); team 0 holds `meter`. */
function duel(meter = SNAPBACK_COST): SimWorld {
  const setup: MatchSetup = {
    simVersion: 18, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: ['sindarosa', 'cyclonius'].map((c) => ({ character: characterId(c), xp: 1 })),
    p2: ['pax', 'curomo'].map((c) => ({ character: characterId(c), xp: 1 })),
  };
  const w = skipIntro(createMatch(setup));
  w.state.arcade[ARCADE_TEAM_BASE + ArcadeT.meter] = Math.min(meter, METER_MAX);
  return w;
}
const meter0 = (w: SimWorld): number => w.state.arcade[ARCADE_TEAM_BASE + ArcadeT.meter] ?? 0;
const slot1 = (w: SimWorld): number => w.state.teams[TEAM_STRIDE + TeamField.activeSlot] ?? 0;
const fire = (w: SimWorld, enabled = true): boolean => forceSnapback(w, new EventSink(now(w.state)), 0, enabled);

describe('forceSnapback', () => {
  it('is refused when the flag is off (default)', () => {
    const w = duel();
    const h = hash(w.state);
    expect(forceSnapback(w, new EventSink(0), 0)).toBe(false);
    expect(hash(w.state)).toBe(h);
  });
  it('is refused in a super', () => {
    const w = duel();
    w.state.arcade[ARCADE_TEAM_BASE + ARCADE_T + ArcadeT.superState] = 1; // super entity 0, owned by Pax
    w.state.owner[0] = 2;
    const h = hash(w.state);
    expect(fire(w)).toBe(false);
    expect(hash(w.state)).toBe(h);
  });
  it('is refused while the victim is invulnerable', () => {
    const w = duel();
    w.state.arcade[2 * ARCADE_E + ArcadeE.invulnUntil] = now(w.state) + 10;
    expect(fire(w)).toBe(false);
  });
  it('is refused with no living bench', () => {
    const w = duel();
    w.state.flags[3] = (w.state.flags[3] ?? 0) | EntityFlag.dead;
    expect(fire(w)).toBe(false);
  });
  it('is refused short of meter', () => {
    const w = duel(SNAPBACK_COST - 1);
    expect(fire(w)).toBe(false);
    expect(meter0(w)).toBe(SNAPBACK_COST - 1);
  });
  it('swaps the victim out, spends meter, books no victim cooldown and locks the attacker', () => {
    const w = duel(SNAPBACK_COST + 5);
    expect(slot1(w)).toBe(0);
    const cd = w.state.teams[TEAM_STRIDE + TeamField.swapCooldownUntil] ?? 0;
    expect(fire(w)).toBe(true);
    expect(slot1(w)).toBe(1);
    expect(((w.state.flags[2] ?? 0) & EntityFlag.benched) !== 0).toBe(true);
    expect(((w.state.flags[3] ?? 0) & EntityFlag.benched) !== 0).toBe(false);
    expect(meter0(w)).toBe(5);
    expect(w.state.teams[TEAM_STRIDE + TeamField.swapCooldownUntil]).toBe(cd);
    expect(w.state.arcade[ArcadeE.supportCastUntil]).toBe(now(w.state) + SNAPBACK_RECOVERY_TICKS);
    expect(isFree(w.state, 0)).toBe(false);
  });
  it('is deterministic', () => {
    const a = duel(), b = duel();
    fire(a);
    fire(b);
    expect(hash(a.state)).toBe(hash(b.state));
  });
});
