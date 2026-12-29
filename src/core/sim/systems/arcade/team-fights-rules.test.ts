/**
 * Seeded random 2v2 and 3v3 Arcade fights, every released hero, with the fight rules checked after every tick
 * (team-fights-rules-kit.ts): speed comes back after slows and boosts, the bench and the knocked out stay out of the
 * fight, one hero a side on the field and inside the arena, nothing outlives its limit, a new round starts clean, and a
 * snapshot restored into a fresh match replays to the same hash, also from the tick of a tag or knockout.
 */
import { describe, expect, it } from 'vitest';
import { ASSIST_TABLE } from '../../../data/arcade-assist';
import { TrapKind } from '../../../data/arcade-traps';
import { characterId } from '../../../data/ids';
import { seedSfc32 } from '../../../rng/seed';
import { SimEventKind } from '../../events';
import { controlledId } from '../movement';
import { isStunned } from './stun';
import { fightSetup, playFight, runner } from './team-fights-rules-kit';

const FIGHTS = 14;
const MAX_TICKS = 3000;

describe('random team fights keep the fight rules', () => {
  it('fields every released hero in teams of two and three', () => {
    const setups = Array.from({ length: FIGHTS }, (_, i) => fightSetup(i));
    expect(new Set(setups.map((s) => s.p1.length))).toEqual(new Set([2, 3]));
    const used = new Set(setups.flatMap((s) => [...s.p1, ...s.p2].map((r) => r.character)));
    expect(used).toEqual(new Set(ASSIST_TABLE.map((r) => characterId(r.hero))));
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

describe('random fights that lean on Run, stun break and Mote Swarm keep the same rules', () => {
  it('1v1, 2v2 and 3v3 end with no rule broken', () => {
    const broken: string[] = [];
    const seen = { stunBreaks: 0, motesBroken: 0, ended: 0 };
    for (let i = 0; i < 3; i++) {
      const size = 1 + (i % 3);
      const base = fightSetup(i);
      const team = (heroes: readonly string[]) => heroes.slice(0, size).map((h) => ({ character: characterId(h), xp: 0 }));
      const setup = {
        ...base, flags: { ...base.flags, yAssist: size > 1 },
        p1: team(['wispera', 'sindarosa', 'curomo']), p2: team(['wispera', 'kindrel', 'fiara']),
      };
      let stunned: number[] = [];
      const r = playFight(i, 30_000, {
        setup,
        players: [runner(seedSfc32(i, 'runner-p1'), 0), runner(seedSfc32(i, 'runner-p2'), 1)],
        check: (w, events) => {
          for (const e of events) {
            if (e.kind === SimEventKind.runStarted && stunned.includes(e.sourceId)) seen.stunBreaks++;
            if (e.kind === SimEventKind.trapTriggered && e['trap'] === TrapKind.minion && e['reason'] === 3) seen.motesBroken++;
            if (e.kind === SimEventKind.matchEnded) seen.ended++;
          }
          stunned = [0, 1].map((t) => controlledId(w, t)).filter((id) => id >= 0 && isStunned(w.state, id));
        },
      });
      for (const [rule, first] of r.broken) broken.push(`${rule}: ${first}`);
    }
    expect(broken).toEqual([]);
    expect(seen.ended).toBe(3);
    expect(seen.stunBreaks).toBeGreaterThan(0);
    expect(seen.motesBroken).toBeGreaterThan(0);
  });
});
