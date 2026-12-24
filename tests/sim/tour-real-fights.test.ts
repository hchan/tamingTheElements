import { describe, expect, it } from 'vitest';
import { dailyDate, longestGap, parseCurve, summarizeFights, withRule, type FightStats } from '../../tools/sim/tour-real-fights-stats';

const fight = (over: Partial<FightStats>): FightStats => ({
  finished: true, outcome: 'win', ticks: 5000, rounds: 2, timeOvers: 0, taken: [100, 200], hazardTaken: [0, 0],
  hazardStrikes: 0, patches: 0, swaps: 0, quietTicks: 50, lifePm: 1000, element: 1, ...over,
});

// A literal pick: tests/** may not import the app's pick module (no-dom-imports-in-tests).
type Pick = Parameters<typeof withRule>[0];
const PICK: Pick = { player: 'sindarosa' as Pick['player'], enemy: 'rokcore' as Pick['enemy'], level: 'normal' };

describe('World Tour real fights runner', () => {
  it('counts the stretch after the last hit, and a fight with no hit at all, as quiet', () => {
    expect(longestGap([100, 150], 1000)).toBe(850);
    expect(longestGap([600, 700], 750)).toBe(600);
    expect(longestGap([], 400)).toBe(400);
  });

  it('reads a nine-stage curve and rejects a short or misspelt one', () => {
    const curve = parseCurve('easy,easy,normal+up,normal,normal,hard,hard,hard,hard+foeup');
    expect(curve[2]).toEqual({ level: 'normal', handicap: 'player-up' });
    expect(curve[7]).toEqual({ level: 'hard', handicap: 'even' });
    expect(curve[8]).toEqual({ level: 'hard', handicap: 'enemy-up' });
    expect(() => parseCurve('easy')).toThrow(RangeError);
    expect(() => parseCurve('easy,easy,medium,normal,normal,hard,hard,hard,hard')).toThrow(RangeError);
  });

  it('replaces the level and the handicap of a stage pick', () => {
    const base = { ...PICK, handicap: 'player-up' as const };
    expect(withRule(base, { level: 'hard', handicap: 'even' })).not.toHaveProperty('handicap');
    expect(withRule(PICK, { level: 'easy', handicap: 'player-up' })).toMatchObject({ level: 'easy', handicap: 'player-up' });
  });

  it('keeps Daily dates real past the end of December', () => {
    expect(dailyDate(0)).toBe('2026-12-10');
    expect(dailyDate(7)).toBe('2026-12-31');
    expect(dailyDate(8)).toBe('2027-01-03');
  });

  it('totals outcomes and the longest quiet stretch in a report row', () => {
    const row = summarizeFights([fight({}), fight({ outcome: 'lose', quietTicks: 500 }), fight({ outcome: 'stuck' })]);
    expect(row).toContain('n=3 win=1 lose=1 draw=0 stuck=1');
    expect(row).toContain('quietMax=10s');
    expect(() => summarizeFights([])).toThrow(RangeError);
  });
});
