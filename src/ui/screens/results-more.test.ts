import { describe, expect, it } from 'vitest';
import { levelFromXp } from '@core/menu-index';
import type { MatchReport } from '@core/menu-index';
import { resultsView } from './results';
import { OPPONENT_QUOTES, WIN_QUOTES, winQuote } from './win-quotes';

const xpBlock = (name: string, after: number): NonNullable<MatchReport['xp']> => ({
  characterName: name,
  gained: 5,
  before: 0,
  after,
  levelBefore: 1,
  levelAfter: 3,
  leveledUp: true,
});
const report = (name: string, after: number, captured: MatchReport['captured'] = []): MatchReport => ({
  winner: 0,
  victory: true,
  xp: xpBlock(name, after),
  captured,
  gameCompleted: false,
});

describe('resultsView details', () => {
  it('level line shows the level after the match, not before', () => {
    const v = resultsView({ report: report('Fiara', 40), chapter: 1, objectivesMet: false });
    expect(v.xpLines).toEqual(['XP gained : 5', 'Current XP : 40', 'You are now Level : 3']);
  });

  it('captured text uses the level derived from experience', () => {
    const exp = 12;
    expect(levelFromXp(exp)).not.toBe(exp);
    const v = resultsView({ report: report('Fiara', 1, [{ characterName: 'Aqua', experience: exp }]), chapter: 1, objectivesMet: false });
    expect(v.captured).toEqual([{ name: 'Aqua', text: `Aqua Level : ${String(levelFromXp(exp))}` }]);
  });

  it('quote is keyed on the winner name and the XP after, not zero', () => {
    const hero = Object.keys(WIN_QUOTES).find((k) => (WIN_QUOTES[k]?.length ?? 0) > 1) ?? '';
    expect(hero).not.toBe('');
    let after = 0;
    for (let s = 1; s < 500 && after === 0; s++) if (winQuote(hero, s) !== winQuote(hero, 0)) after = s;
    expect(after).toBeGreaterThan(0);
    const v = resultsView({ report: report(hero, after), chapter: 1, objectivesMet: false });
    expect(v.quote).toBe(winQuote(hero, after));
    expect(v.quote).not.toBe(winQuote(hero, 0));
    expect(v.quote).not.toBe(winQuote(null, after));
  });

  it('practice (no xp) uses the generic quote', () => {
    const v = resultsView({ report: { ...report('Fiara', 1), xp: null }, chapter: 1, objectivesMet: false });
    expect(v.quote).toBe(winQuote(null, 0));
    expect(v.avatarName).toBeNull();
  });

  it('opponent selects the rival pool when one exists', () => {
    const key = Object.keys(OPPONENT_QUOTES)[0] ?? '';
    const [hero = '', opp = ''] = key.split('>');
    expect(opp).not.toBe('');
    const rivalLines = OPPONENT_QUOTES[key] ?? [];
    const v = resultsView({ report: report(hero, 3), chapter: 1, objectivesMet: false, opponent: opp });
    expect(v.quote).toBe(winQuote(hero, 3, opp));
    expect(rivalLines).toContain(v.quote);
    const plain = resultsView({ report: report(hero, 3), chapter: 1, objectivesMet: false });
    expect(rivalLines).not.toContain(plain.quote);
  });
});
