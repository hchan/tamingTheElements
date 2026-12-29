import { describe, expect, it } from 'vitest';
import { SAVE_LIMITS, type MatchReport, type SaveV2 } from '@core/menu-index';
import { capGarrison } from './garrison-cap';

const hero = (characterName: string): { characterName: string; experience: number } => ({ characterName, experience: 0 });

/** A result for a Garrison of `before` heroes that Snagged `snagged`, who the rules have appended. */
function result(before: number, snagged: readonly string[]): { save: SaveV2; report: MatchReport } {
  const garrison = [...Array.from({ length: before }, (_, i) => hero(`old${String(i)}`)), ...snagged.map(hero)];
  return {
    save: { garrison } as unknown as SaveV2,
    report: { winner: 0, victory: true, xp: null, gameCompleted: false, captured: snagged.map(hero) },
  };
}
const names = (list: readonly { characterName: string }[]): string[] => list.map((g) => g.characterName);
const max = SAVE_LIMITS.garrisonMax;

describe('capGarrison', () => {
  it('keeps everyone when the Snags fill the Garrison exactly', () => {
    const r = result(max - 2, ['a', 'b']);
    expect(capGarrison(max - 2, r)).toBe(r);
  });

  it('turns away the Snags past the limit, in order, and drops no old hero', () => {
    const out = capGarrison(max - 1, result(max - 1, ['a', 'b', 'c']));
    expect(out.save.garrison).toHaveLength(max);
    expect(names(out.save.garrison).slice(-2)).toEqual([`old${String(max - 2)}`, 'a']);
    expect(names(out.report.captured)).toEqual(['a']);
    expect(names(out.report.turnedAway ?? [])).toEqual(['b', 'c']);
  });

  it('takes nobody into a full Garrison', () => {
    const out = capGarrison(max, result(max, ['a']));
    expect(out.save.garrison).toHaveLength(max);
    expect(out.report.captured).toEqual([]);
    expect(names(out.report.turnedAway ?? [])).toEqual(['a']);
  });

  it('does not cut heroes from a Garrison already over the limit', () => {
    const out = capGarrison(max + 3, result(max + 3, ['a']));
    expect(out.save.garrison).toHaveLength(max + 3);
    expect(names(out.report.turnedAway ?? [])).toEqual(['a']);
  });
});
