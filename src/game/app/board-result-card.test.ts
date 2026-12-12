import { describe, expect, it } from 'vitest';
import { boardLine, type BoardLineEvent } from './board-lines';
import { boardCardLayout, boardResultCard, type BoardFightOutcome } from './board-result-card';

const BANNED = /classic|arcade|ruleset|capture/i;

const base: BoardFightOutcome = {
  attackerHero: 'pax',
  defenderHero: 'fiara',
  attackerSide: 0,
  attackerWins: true,
  attackerHp: 40,
  defenderHp: 0,
  band: 'fire',
};
const contest: BoardLineEvent = { kind: 'contest', attacker: 'pax', defender: 'fiara', band: 'fire' };

describe('boardResultCard', () => {
  it('attacker wins', () => {
    const c = boardResultCard(contest, base);
    expect(c.winner).toEqual({ hero: 'pax', side: 0, hp: 40 });
    expect(c.loser).toEqual({ hero: 'fiara', side: 1, hp: 0 });
    expect(c.hpLeft).toBe(40);
    expect(c.stage).toBe('Fire stage');
    expect(c.headline).toBe('Pax wins on Fire stage');
    expect(c.line).toBe(boardLine(contest));
  });

  it('defender wins', () => {
    const c = boardResultCard(contest, { ...base, attackerSide: 1, attackerWins: false, attackerHp: 0, defenderHp: 25 });
    expect(c.winner).toEqual({ hero: 'fiara', side: 0, hp: 25 });
    expect(c.loser).toEqual({ hero: 'pax', side: 1, hp: 0 });
    expect(c.hpLeft).toBe(25);
  });

  it('draw at the round cap has no winner', () => {
    const tie: BoardLineEvent = { kind: 'tie' };
    const c = boardResultCard(tie, { ...base, attackerHp: 30, defenderHp: 30 });
    expect(c.winner).toBeNull();
    expect(c.loser).toBeNull();
    expect(c.hpLeft).toBe(0);
    expect(c.headline).toBe('Draw on Fire stage');
    expect(c.line).toBe('Draw at the round limit, equal health.');
  });

  it('Nexus Void fight uses the Nexus labels', () => {
    const win: BoardLineEvent = { kind: 'win', endedBy: 'nexus', winner: 0 };
    const c = boardResultCard(win, { ...base, band: 'void' });
    expect(c.stage).toBe('Nexus Void');
    expect(c.headline).toBe('Pax wins on Nexus Void');
    expect(c.line).toBe('Player one wins by holding the Nexus.');
  });

  it('labels use board-lines words and no banned words', () => {
    for (const band of ['fire', 'water', 'air', 'earth', 'void'] as const) {
      const c = boardResultCard({ ...contest, band }, { ...base, band });
      expect(c.line).toBe(boardLine({ ...contest, band }));
      expect(`${c.stage} ${c.headline} ${c.line}`).not.toMatch(BANNED);
    }
  });
});

describe('boardCardLayout', () => {
  it('centres the panel and lists headline, health, announcer line and hint', () => {
    const l = boardCardLayout(boardResultCard(contest, base), 800, 600);
    expect(l.rect).toEqual({ x: 190, y: 225, w: 420, h: 150 });
    expect(l.lines).toEqual(['Pax wins on Fire stage', 'Pax has 40 health left', boardLine(contest), 'Press any key']);
    expect(l.lines.join(' ')).not.toMatch(BANNED);
  });

  it('shrinks to a small view and words a draw', () => {
    const tie: BoardLineEvent = { kind: 'tie' };
    const l = boardCardLayout(boardResultCard(tie, base), 300, 100);
    expect(l.rect).toEqual({ x: 0, y: 0, w: 300, h: 100 });
    expect(l.lines[0]).toBe('Draw on Fire stage');
    expect(l.lines[1]).toBe('Pax and Fiara are level');
  });

  it('rounds a fractional health up so a living hero never shows 0', () => {
    const l = boardCardLayout(boardResultCard(contest, { ...base, attackerHp: 35.052097076956365 }), 800, 600);
    expect(l.lines[1]).toBe('Pax has 36 health left');
    const low = boardCardLayout(boardResultCard(contest, { ...base, attackerHp: 0.2 }), 800, 600);
    expect(low.lines[1]).toBe('Pax has 1 health left');
  });
});
