/**
 * Seeded random 2v2 and 3v3 Arcade fights, every released hero, with the fight rules checked after every tick
 * (team-fights-rules-kit.ts): speed comes back after slows and boosts, the bench and the knocked out stay out of the
 * fight, one hero a side on the field and inside the arena, nothing outlives its limit, a new round starts clean, and a
 * snapshot restored into a fresh match replays to the same hash, also from the tick of a tag or knockout.
 */
import { describe, expect, it } from 'vitest';
import { ASSIST_TABLE } from '../../../data/arcade-assist';
import { characterId } from '../../../data/ids';
import { fightSetup, playFight } from './team-fights-rules-kit';

const FIGHTS = 14;
const MAX_TICKS = 3000;

describe('random team fights keep the fight rules', () => {
  it('fields every released hero in teams of two and three', () => {
    const setups = Array.from({ length: FIGHTS }, (_, i) => fightSetup(i));
    expect(new Set(setups.map((s) => s.p1.length))).toEqual(new Set([2, 3]));
    const used = new Set(setups.flatMap((s) => [...s.p1, ...s.p2].map((r) => r.character)));
    expect(used.size).toBe(ASSIST_TABLE.length);
    expect([...used].sort()).toEqual(ASSIST_TABLE.map((r) => characterId(r.hero)).sort());
  });

  it('breaks no rule on any tick', { timeout: 240_000 }, () => {
    const broken: string[] = [];
    const seen = { tags: 0, knockouts: 0, assists: 0, supers: 0, resets: 0, gems: 0, replays: 0 };
    for (let i = 0; i < FIGHTS; i++) {
      const r = playFight(i, MAX_TICKS);
      for (const [rule, first] of r.broken) broken.push(`${rule}: ${first}`);
      for (const k of Object.keys(seen) as (keyof typeof seen)[]) seen[k] += r.seen[k];
    }
    expect(broken).toEqual([]);
    // The fights must reach the cases the rules are about.
    for (const n of Object.values(seen)) expect(n).toBeGreaterThan(0);
  });
});
