import { describe, expect, it } from 'vitest';
import { RACES, type MatchOptions } from '../../tools/sim/run-match-types';
import { runMatch } from '../../tools/sim/run-match-sim';

const [A, B, C] = [RACES[0] ?? 'fire', RACES[1] ?? 'water', RACES[2] ?? 'air'];
const base: MatchOptions = {
  raceA: A,
  raceB: B,
  agentA: 'scripted',
  agentB: 'scripted',
  seed: 1,
  level: 1,
  difficulty: 1,
  aIsTeam0: true,
  maxTicks: 150,
};

describe('runMatch (tools/sim/run-match-sim)', () => {
  it('is deterministic for the same options', () => {
    expect(runMatch(base)).toEqual(runMatch(base));
  });

  it('returns the seed and side flag, and no fun block in classic', () => {
    const r = runMatch({ ...base, seed: 7, aIsTeam0: false });
    expect(r.seed).toBe(7);
    expect(r.aIsTeam0).toBe(false);
    expect(r).not.toHaveProperty('fun');
  });

  it('ends on the tick cap as a timeout draw when nobody can act', () => {
    const r = runMatch({ ...base, agentA: 'idle', agentB: 'idle', maxTicks: 40, stalemateTicks: 1000 });
    expect(r.ticks).toBe(40);
    expect(r.endReason).toBe('timeout');
    expect(r.winner).toBe('draw');
    expect(r.damageBySide).toEqual({ a: 0, b: 0 });
    expect(r.damageByAbility).toEqual({});
  });

  it('ends as a stalemate when HP never changes for stalemateTicks', () => {
    const r = runMatch({ ...base, agentA: 'idle', agentB: 'idle', maxTicks: 500, stalemateTicks: 25 });
    expect(r.endReason).toBe('stalemate');
    expect(r.ticks).toBe(25);
    expect(r.winner).toBe('draw');
  });

  it('calls onTick once per step with 1-based ticks', () => {
    const seen: number[] = [];
    const r = runMatch({
      ...base,
      agentA: 'idle',
      agentB: 'idle',
      maxTicks: 5,
      onTick: (_w, agents, t) => {
        expect(agents).toHaveLength(2);
        seen.push(t);
      },
    });
    expect(seen).toEqual([1, 2, 3, 4, 5]);
    expect(r.ticks).toBe(5);
  });

  it('plays to a KO with attributed damage when the scripted side fights an idle one', () => {
    const r = runMatch({ ...base, agentB: 'idle', maxTicks: 3000, stalemateTicks: 3000 });
    expect(r.endReason).toBe('ko');
    expect(r.winner).toBe('a');
    // damageBySide is damage dealt BY that side.
    expect(r.damageBySide.a).toBe(110);
    expect(r.damageBySide.b).toBe(0);
  });

  it('maps the winner to the right side when A plays team 1', () => {
    const r = runMatch({ ...base, aIsTeam0: false, agentB: 'idle', maxTicks: 3000, stalemateTicks: 3000 });
    expect(r.endReason).toBe('ko');
    expect(r.winner).toBe('a');
    expect(r.damageBySide.a).toBe(110);
    expect(r.damageBySide.b).toBe(0);
  });

  it('the idle side loses when the scripted side is B', () => {
    const r = runMatch({ ...base, agentA: 'idle', maxTicks: 3000, stalemateTicks: 3000 });
    expect(r.winner).toBe('b');
  });

  it('rounds damage to 3 decimals', () => {
    const r = runMatch({ ...base, agentB: 'idle', maxTicks: 600 });
    for (const v of [...Object.values(r.damageByAbility), r.damageBySide.a, r.damageBySide.b]) {
      expect(Math.round(v * 1000) / 1000).toBe(v);
    }
  });

  it('accepts explicit rosters, team sizes and a custom race list', () => {
    expect(runMatch({ ...base, rosterA: [A, C], rosterB: [B, A], maxTicks: 30 }).ticks).toBeLessThanOrEqual(30);
    expect(runMatch({ ...base, teamSize: 2, agentB: 'random', maxTicks: 30 }).ticks).toBeLessThanOrEqual(30);
    expect(runMatch({ ...base, teamSize: 3, races: [A, B, C, RACES[3] ?? A], maxTicks: 30 }).ticks).toBeLessThanOrEqual(30);
  });

  it('level raises xp without breaking the run', () => {
    expect(runMatch({ ...base, level: 3, maxTicks: 30 }).ticks).toBeLessThanOrEqual(30);
  });

  describe('arcade ruleset', () => {
    const arc: MatchOptions = { ...base, ruleset: 'arcade', maxTicks: 200 };

    it('adds a fun block and is deterministic', () => {
      const r = runMatch(arc);
      expect(r).toHaveProperty('fun');
      expect(runMatch(arc)).toEqual(r);
    });

    it('honours noTraps, cc, aiLevel, frozenV1 and team size', () => {
      expect(runMatch({ ...arc, teamSize: 2, noTraps: true, cc: true, aiLevel: 5, frozenV1: 'a' }).ticks).toBeLessThanOrEqual(200);
      expect(runMatch({ ...arc, noTraps: true, frozenV1: 'b' }).ticks).toBeLessThanOrEqual(200);
    });

    it('attributes hits to named abilities and totals match per-side damage', () => {
      const r = runMatch({ ...arc, agentB: 'idle', maxTicks: 3000, stalemateTicks: 3000 });
      const total = Object.values(r.damageByAbility).reduce((x, y) => x + y, 0);
      expect(total).toBeCloseTo(1113.03, 3); // pinned seeded value, re-measured at SIM_VERSION 186 (day-phase damage live); 181 was 1138.617
      expect(Math.abs(total - (r.damageBySide.a + r.damageBySide.b))).toBeLessThan(0.01);
    });
  });
});

describe('runMatch TTE_SIM_FLAGS override (M10a)', () => {
  const withEnv = <T>(v: string, f: () => T): T => {
    const prev = process.env['TTE_SIM_FLAGS'];
    process.env['TTE_SIM_FLAGS'] = v;
    try {
      return f();
    } finally {
      if (prev === undefined) delete process.env['TTE_SIM_FLAGS'];
      else process.env['TTE_SIM_FLAGS'] = prev;
    }
  };

  it('rejects an unknown flag name with a clear error', () => {
    expect(() => withEnv('withNothing', () => runMatch(base))).toThrow(/TTE_SIM_FLAGS.*unknown sim flag "withNothing"/);
  });

  it('feeds the override into the SimFlags the match plays (rulesetArcade=1 changes a classic run)', () => {
    const plain = runMatch(base);
    const forced = withEnv('rulesetArcade=1', () => runMatch(base));
    expect(forced).not.toEqual(plain);
    expect(runMatch(base)).toEqual(plain); // env restored: defaults unchanged
  });
});
