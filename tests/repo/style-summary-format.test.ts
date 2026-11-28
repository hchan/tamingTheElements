import { describe, expect, it } from 'vitest';
import { compositionOf, formatStyleDeltas, formatStyleSummary, styleSummary, type StyleSummary } from '../../tools/sim/style-summary';

const summary = (): StyleSummary =>
  styleSummary(
    [{ a: 'curomo', b: 'fiara', matches: 10, winsA: 6, winsB: 3, draws: 1 }],
    [
      { race: 'curomo', element: 'water', winRate: 0.6 },
      { race: 'fiara', element: 'fire', winRate: 0.4 },
    ],
  );

describe('style-summary text helpers', () => {
  it('compositionOf sorts M before R and rejects unknown races', () => {
    expect(compositionOf(['fiara', 'curomo'])).toBe('MR');
    expect(compositionOf(['fiara', 'lavax'])).toBe('RR');
    expect(compositionOf(['curomo'])).toBe('M');
    expect(() => compositionOf(['nobody'])).toThrow(/no HERO_STYLE row/);
  });

  it('formatStyleSummary prints the matrix, headline lines and element rows', () => {
    const out = formatStyleSummary(summary());
    expect(out).toContain('Style matrix (win rate of the row style):');
    expect(out).toContain('melee vs ranged');
    expect(out).toContain('mean win rate: melee 0.600');
    expect(out).toMatch(/top 6: 1 melee, 1 ranged/);
    expect(out).toMatch(/water\s+melee 0\.600, ranged n\/a/);
    expect(out).not.toContain('team ');
  });

  it('formatStyleDeltas notes a missing baseline and prints signed pp deltas', () => {
    const cur = summary();
    expect(formatStyleDeltas(undefined, cur)).toMatch(/no styleSummary in the baseline/);
    const same = formatStyleDeltas(cur, cur).split('\n');
    expect(same).toHaveLength(2);
    expect(same[0]).toContain('(+0.0pp)');
    expect(same[1]).toContain('(report only)');
    const worse: StyleSummary = { ...cur, meanWinRate: { melee: 0.5, ranged: 0.5 } };
    expect(formatStyleDeltas(cur, worse)).toContain('-10.0pp');
  });
});
