import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { DEAD_PER_MIN, compareLevels, foeDistance, formatCompare, splitDelta, parseUsageRows, OVERUSED_SHARE, RARE_PER_MIN, SLOTS, countMoveEvent, emptyMoves, emptyUsage, judge, measure, parseSeeds, parseUsageArgs, raceLevels, report, type SlotUsage, type UsageRow } from '../../tools/sim/ability-usage';
import { SimEventKind, type SimEvent } from '../../src/core/sim/events';
import { RACES } from '../../tools/sim/run-match';

const slot = (over: Partial<SlotUsage>): SlotUsage => ({ race: 'x', slot: 0, ability: 'a', kind: 'range', matches: 1, ticks: 3000, casts: 0, activeTicks: 0, hits: 0, damage: 0, ...over });

describe('damage per cast', () => {
  it('divides damage by casts and is 0 when the slot never cast', () => {
    const [a, b] = judge([slot({ casts: 4, damage: 30 }), slot({ slot: 1, casts: 0, damage: 0 })]);
    expect(a?.damagePerCast).toBeCloseTo(7.5);
    expect(b?.damagePerCast).toBe(0);
  });

  it('pairs rows by race and slot and returns the damage-per-cast delta, skipping unpaired rows', () => {
    const lo = judge([slot({ race: 'r', casts: 2, damage: 10 }), slot({ race: 'r', slot: 1, casts: 1, damage: 4 }), slot({ race: 'only-a', casts: 1, damage: 1 })]);
    const hi = judge([slot({ race: 'r', slot: 1, casts: 2, damage: 20 }), slot({ race: 'r', casts: 2, damage: 6 })]);
    const d = compareLevels(lo, hi);
    expect(d.map((x) => [x.race, x.slot, x.a, x.b, x.delta])).toEqual([['r', 0, 5, 3, -2], ['r', 1, 4, 10, 6]]);
  });
});

describe('split by range', () => {
  it('splits the damage-per-cast change exactly into hit-rate and damage-per-hit parts', () => {
    const a = judge([slot({ casts: 10, hits: 5, damage: 50, distSum: 1000 })])[0] as UsageRow;
    const b = judge([slot({ casts: 10, hits: 2, damage: 30, distSum: 1500 })])[0] as UsageRow;
    const d = splitDelta(a, b);
    expect(d.fromHitRate + d.fromDamagePerHit).toBeCloseTo(d.dDamagePerCast);
    expect(d.dDamagePerCast).toBeCloseTo(-2);
    expect(d.dHitRate).toBeCloseTo(-0.3);
    expect(d.dDamagePerHit).toBeCloseTo(5);
    expect(d.dDistance).toBeCloseTo(50);
  });

  it('measures the distance to the nearest other fighter', () => {
    expect(foeDistance([0, 3, 100], [0, 4, 0], 0, [0, 1, 2])).toBe(5);
    expect(foeDistance([0], [0], 0, [0])).toBe(0);
  });
});

describe('--compare path', () => {
  it('reads rows from a written JSON file and prints one line per paired slot plus the mean', () => {
    const base = judge([slot({ race: 'r', casts: 2, damage: 10 }), slot({ race: 'r', slot: 1, casts: 1, damage: 4 })]);
    const cur = judge([slot({ race: 'r', casts: 2, damage: 6 }), slot({ race: 'r', slot: 1, casts: 2, damage: 20 })]);
    const lines = formatCompare(compareLevels(parseUsageRows(JSON.stringify({ rows: base })), cur));
    expect(lines).toHaveLength(4);
    expect(lines[1]).toMatch(/r\s+0\s+a\s+5\.0\s+3\.0\s+-2\.0$/);
    expect(lines[2]).toMatch(/\+6\.0$/);
    expect(lines[3]).toContain('over 2 slots: 4.00');
    expect(() => parseUsageRows('{}')).toThrow(/rows/);
  });
});

describe('ability usage verdicts', () => {
  it('calls a never-cast slot dead and a slow one rare', () => {
    const [dead, rare] = judge([slot({ casts: 0 }), slot({ slot: 1, casts: 1 })]);
    expect(dead?.verdict).toBe('dead');
    expect(rare?.verdict).toBe('rare');
  });

  it('flags a slot that takes most of the hero casts as overused, and keeps a balanced kit ok', () => {
    const [a, b] = judge([slot({ casts: 60 }), slot({ slot: 1, casts: 1 })]);
    expect(a?.castShare).toBeGreaterThan(OVERUSED_SHARE);
    expect(a?.verdict).toBe('overused');
    expect(b?.verdict).toBe('rare');
    const [c, d] = judge([slot({ casts: 30 }), slot({ slot: 1, casts: 20 })]);
    expect([c?.verdict, d?.verdict]).toEqual(['ok', 'ok']);
  });

  it('computes rates per fighter-minute, uptime and hits per cast', () => {
    const [r] = judge([slot({ ticks: 6000, casts: 10, activeTicks: 1500, hits: 5 })]);
    expect(r?.castsPerMinute).toBeCloseTo(5);
    expect(r?.uptime).toBeCloseTo(0.25);
    expect(r?.hitsPerCast).toBeCloseTo(0.5);
    expect(DEAD_PER_MIN).toBeLessThan(RARE_PER_MIN);
  });

  it('lists every playable race with its two slots', () => {
    const u = emptyUsage();
    expect([...u.keys()]).toEqual([...RACES]);
    for (const rows of u.values()) expect(rows).toHaveLength(SLOTS);
  });
});

// No explicit timeout: vitest.config.ts sets the generous load-proof one (an explicit 120 s here overrode it and failed under load).
// One shared full round-robin (usage plus move counts) serves both the measurement and the move-usage tests; the
// determinism re-run below stays a separate plain call, so passing `moves` is also checked not to change the usage.
let sharedRun: { usage: ReturnType<typeof measure>; moves: ReturnType<typeof emptyMoves> } | undefined;
const shared = (): NonNullable<typeof sharedRun> => {
  if (!sharedRun) {
    const moves = emptyMoves();
    sharedRun = { usage: measure('arcade', 1, 1, 3, RACES, moves), moves };
  }
  return sharedRun;
};

describe('ability usage measurement', () => {
  it('counts casts and hits from a real Arcade run, deterministically, without touching the sim', () => {
    const run = (): ReturnType<typeof report> => report(measure('arcade', 1, 1, 3));
    const a = report(shared().usage);
    expect(a.rows).toHaveLength(RACES.length * SLOTS);
    // One seed, all pairings: every hero plays one match against each other hero.
    expect(a.rows.every((r) => r.matches === RACES.length - 1)).toBe(true);
    expect(a.rows.reduce((n, r) => n + r.casts, 0)).toBeGreaterThan(0);
    expect(a.rows.reduce((n, r) => n + r.hits, 0)).toBeGreaterThan(0);
    expect(run().rows.map((r) => r.casts)).toEqual(a.rows.map((r) => r.casts));
  });
});

describe('non-slot move usage', () => {
  const ev = (kind: number, sourceId: number, extra: Record<string, number> = {}): SimEvent => ({ tick: 1, sourceId, kind: kind as SimEvent['kind'], seq: 0, ...extra });

  it('books dash, charge and weather on the actor and parry and guard on the defender', () => {
    const m = emptyMoves(['a', 'b']);
    const of = (id: number) => m.get(id === 0 ? 'a' : 'b');
    for (const e of [ev(SimEventKind.dashed, 0), ev(SimEventKind.chargeStarted, 0), ev(SimEventKind.weatherChanged, 1), ev(SimEventKind.parried, 9, { target: 1, attacker: 0 }), ev(SimEventKind.guarded, 9, { target: 0, attacker: 1 })]) countMoveEvent(e, of);
    expect(m.get('a')).toMatchObject({ dashes: 1, charges: 1, weather: 0, parries: 0, guards: 1 });
    expect(m.get('b')).toMatchObject({ dashes: 0, weather: 1, parries: 1, guards: 0 });
  });

  it('counts moves from a real Arcade run', () => {
    const { moves } = shared();
    const sum = (f: 'dashes' | 'parries' | 'guards' | 'weather' | 'charges'): number => [...moves.values()].reduce((n, m) => n + m[f], 0);
    expect(sum('dashes')).toBeGreaterThan(0);
    expect(moves.size).toBeGreaterThan(0);
    expect([...moves.values()].every((m) => m.matches === RACES.length - 1 && m.ticks > 0)).toBe(true);
  });
});

describe('ability usage --seeds', () => {
  it('accepts a positive integer and defaults to 4', () => {
    expect(parseSeeds('3')).toBe(3);
    expect(parseSeeds(undefined)).toBe(4);
  });

  it.each(['abc', 'NaN', '0', '-2', '', '1.5', '0x4', '1e1', ' 3'])('rejects %j with a clear error', (raw) => {
    expect(() => parseSeeds(raw)).toThrow(/--seeds must be a positive integer/);
  });

  it('rejects a digit string beyond the safe-integer range (400 nines is Infinity)', () => {
    expect(() => parseSeeds('9'.repeat(400))).toThrow(/--seeds/);
  });
});

describe('ability usage --seed, --ai-level, --ruleset', () => {
  it('defaults to seed 1, AI level 3, arcade', () => {
    expect(parseUsageArgs({})).toEqual({ seed: 1, aiLevel: 3, ruleset: 'arcade' });
  });

  it('accepts valid values', () => {
    expect(parseUsageArgs({ seed: '7', 'ai-level': '5', ruleset: 'classic' })).toEqual({ seed: 7, aiLevel: 5, ruleset: 'classic' });
  });

  it.each([
    [{ 'ai-level': 'abc' }, /--ai-level/],
    [{ 'ai-level': '9' }, /--ai-level/],
    [{ 'ai-level': '0' }, /--ai-level/],
    [{ 'ai-level': '0x3' }, /--ai-level/],
    [{ 'ai-level': ' 3' }, /--ai-level/],
    [{ seed: 'x' }, /--seed\b/],
    [{ seed: '' }, /--seed\b/],
    [{ seed: '9'.repeat(30) }, /--seed\b/],
    [{ ruleset: 'clasic' }, /--ruleset/],
  ])('rejects %j naming the flag', (values, re) => {
    expect(() => parseUsageArgs(values)).toThrow(re);
  });
});

describe('per-side AI level', () => {
  it('gives each race the level of the side it plays', () => {
    expect(raceLevels(true, 5, 3)).toEqual({ a: 5, b: 3 });
    expect(raceLevels(false, 5, 3)).toEqual({ a: 3, b: 5 });
  });

  it('parses --level-a, --level-b and --track, and keeps the --ai-level default', () => {
    expect(parseUsageArgs({ 'level-a': '5', 'level-b': '3', track: 'a' })).toEqual({ seed: 1, aiLevel: 5, ruleset: 'arcade', levelB: 3, track: 'a' });
    expect(parseUsageArgs({})).toEqual({ seed: 1, aiLevel: 3, ruleset: 'arcade' });
    expect(() => parseUsageArgs({ 'level-b': '9' })).toThrow('--level-b');
  });
});

describe('roster and compare validation', () => {
  it('rejects an unknown --roster naming the flag and accepts the real set', () => {
    expect(() => parseUsageArgs({ roster: 'fulll' })).toThrow('--roster');
    for (const roster of ['legacy', 'released', 'full']) expect(parseUsageArgs({ roster })).toEqual({ seed: 1, aiLevel: 3, ruleset: 'arcade' });
  });

  const run = (args: string[]) => spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/sim/ability-usage.ts', ...args], { encoding: 'utf8', timeout: 120000 });

  it('exits 2 for a missing --compare file before any measuring', () => {
    const r = run(['--seeds', '1', '--compare', 'out/does-not-exist.json']);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('--compare');
    expect(r.stdout).not.toContain('Ability usage');
  });

  it('exits 2 for an unknown --roster', () => {
    const r = run(['--roster', 'fulll']);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('--roster');
    expect(r.stdout).not.toContain('Ability usage');
  });
});
