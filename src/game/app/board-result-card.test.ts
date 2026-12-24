import { describe, expect, it } from 'vitest';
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

describe('boardResultCard', () => {
  it('attacker wins', () => {
    const c = boardResultCard(base);
    expect(c.winner).toEqual({ hero: 'pax', side: 0, hp: 40 });
    expect(c.loser).toEqual({ hero: 'fiara', side: 1, hp: 0 });
    expect(c.hpLeft).toBe(40);
    expect(c.stage).toBe('Fire stage');
    expect(c.headline).toBe('Pax wins on Fire stage');
  });

  it('defender wins', () => {
    const c = boardResultCard({ ...base, attackerSide: 1, attackerWins: false, attackerHp: 0, defenderHp: 25 });
    expect(c.winner).toEqual({ hero: 'fiara', side: 0, hp: 25 });
    expect(c.loser).toEqual({ hero: 'pax', side: 1, hp: 0 });
    expect(c.hpLeft).toBe(25);
  });

  it('Nexus Void fight uses the Nexus labels', () => {
    const c = boardResultCard({ ...base, band: 'void' });
    expect(c.stage).toBe('Nexus Void');
    expect(c.headline).toBe('Pax wins on Nexus Void');
  });
});

describe('boardCardLayout', () => {
  it('centres the panel and lists the winner, who is out, health and hint, each once', () => {
    const l = boardCardLayout(boardResultCard(base), 800, 600);
    expect(l.rect).toEqual({ x: 190, y: 225, w: 420, h: 150 });
    expect(l.lines).toEqual(['Pax wins on Fire stage', 'Fiara is out. Pax has 40 health left', 'Press any key']);
    for (const band of ['fire', 'water', 'air', 'earth', 'void'] as const) {
      expect(boardCardLayout(boardResultCard({ ...base, band }), 800, 600).lines.join(' ')).not.toMatch(BANNED);
    }
  });

  it('shrinks to a small view', () => {
    expect(boardCardLayout(boardResultCard(base), 300, 100).rect).toEqual({ x: 0, y: 0, w: 300, h: 100 });
  });

  it('rounds a fractional health up so a living hero never shows 0', () => {
    const l = boardCardLayout(boardResultCard({ ...base, attackerHp: 35.052097076956365 }), 800, 600);
    expect(l.lines[1]).toBe('Fiara is out. Pax has 36 health left');
    const low = boardCardLayout(boardResultCard({ ...base, attackerHp: 0.2 }), 800, 600);
    expect(low.lines[1]).toBe('Fiara is out. Pax has 1 health left');
  });
});
