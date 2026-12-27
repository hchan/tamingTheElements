import { describe, expect, it } from 'vitest';
import { ASSIST_TABLE } from '../../../data/arcade-assist';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { hash } from '../../hash';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_E, ARCADE_WORLD_BASE, ASSIST_T, ASSIST_TEAM_BASE, AssistT, ArcadeE, ArcadeW, EntityFlag, World as W } from '../../state';
import type { SimWorld } from '../../world';
import { assistCallAllowed, assistCooldownLeft, assistReadyAt, assistRowFor } from './assist';
import { skipIntro } from './round-testkit';

/** Team 1: Pax (entity 2, active) and Curomo (3, bench). */
function duel(): SimWorld {
  const setup: MatchSetup = {
    simVersion: 18, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: ['sindarosa', 'cyclonius'].map((c) => ({ character: characterId(c), xp: 1 })),
    p2: ['pax', 'curomo'].map((c) => ({ character: characterId(c), xp: 1 })),
  };
  return skipIntro(createMatch(setup));
}
const ok = (w: SimWorld, ready = 0, enabled = true): boolean => assistCallAllowed(w, 1, ready, enabled);

describe('assistCallAllowed', () => {
  it('allows a free active hero with a living bench and a ready cooldown, without changing state', () => {
    const w = duel();
    const h = hash(w.state);
    expect(ok(w, now(w.state))).toBe(true);
    expect(hash(w.state)).toBe(h);
  });
  it('defaults to ASSIST_ENABLED (on since SIM_VERSION 183) and is refused when passed off', () => {
    const w = duel();
    expect(assistCallAllowed(w, 1, 0)).toBe(true);
    expect(ok(w, 0, false)).toBe(false);
  });
  it('is refused when the active hero is not free', () => {
    const w = duel();
    w.state.arcade[2 * ARCADE_E + ArcadeE.supportCastUntil] = now(w.state) + 10;
    expect(ok(w)).toBe(false);
  });
  it('is refused during a super freeze', () => {
    const w = duel();
    w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.freezeUntil] = (w.state.world[W.tick] ?? 0) + 5;
    expect(ok(w)).toBe(false);
  });
  it('is refused with no living bench hero', () => {
    const w = duel();
    w.state.flags[3] = (w.state.flags[3] ?? 0) | EntityFlag.dead;
    expect(ok(w)).toBe(false);
  });
  it('is refused while the cooldown is not ready', () => {
    const w = duel();
    expect(ok(w, now(w.state) + 1)).toBe(false);
    expect(ok(w, now(w.state))).toBe(true);
  });
});

describe('assist cooldown state', () => {
  it('reads zero from a missing assist block and leaves the hash alone', () => {
    const w = duel();
    expect(w.state.assist.length).toBe(0);
    const h = hash(w.state);
    expect(assistReadyAt(w, 1)).toBe(0);
    expect(assistCooldownLeft(w, 1)).toBe(0);
    expect(hash(w.state)).toBe(h);
  });
  it('defaults the cooldown argument to the team readyAt in state', () => {
    const w = createMatch({
      simVersion: 18, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, yAssist: true }, chapter: 1, difficulty: 1,
      p1: ['sindarosa', 'cyclonius'].map((c) => ({ character: characterId(c), xp: 1 })),
      p2: ['pax', 'curomo'].map((c) => ({ character: characterId(c), xp: 1 })),
    });
    skipIntro(w);
    const at = ASSIST_TEAM_BASE + 1 * ASSIST_T + AssistT.readyAt;
    expect(assistCallAllowed(w, 1, undefined, true)).toBe(true);
    w.state.assist[at] = now(w.state) + 30;
    expect(assistReadyAt(w, 1)).toBe(now(w.state) + 30);
    expect(assistCooldownLeft(w, 1)).toBe(30);
    expect(assistCooldownLeft(w, 0)).toBe(0);
    expect(assistCallAllowed(w, 1, undefined, true)).toBe(false);
    w.state.assist[at] = now(w.state);
    expect(assistCallAllowed(w, 1, undefined, true)).toBe(true);
  });
});

describe('assistRowFor', () => {
  it('finds each of the 24 rows', () => {
    expect(ASSIST_TABLE).toHaveLength(24);
    for (const r of ASSIST_TABLE) expect(assistRowFor(r.hero)).toBe(r);
  });
  it('returns undefined for an unknown hero', () => {
    expect(assistRowFor('nobody')).toBeUndefined();
  });
});
