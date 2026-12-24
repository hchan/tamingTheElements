import { describe, expect, it } from 'vitest';
import type { BoardState, EndedBy } from '../../core';
import { boardEndCard, boardEndLayout, endChoice, newGameSeed } from './board-end-card';
import { newBoardRun } from './board-run';

const BANNED = /classic|arcade|ruleset|capture|player (one|two)/i;

function ended(endedBy: EndedBy, winner: -1 | 0 | 1, mine = 20, theirs = 10): BoardState {
  const { state } = newBoardRun(1);
  for (const p of state.pieces) p.hp = p.side === 0 ? mine : theirs;
  return Object.assign(state, { endedBy, winner });
}

describe('boardEndCard', () => {
  it.each([
    [ended('wipe', 0), 'You win', 'The computer has no heroes left.'],
    [ended('wipe', 1), 'The computer wins', 'You have no heroes left.'],
    [ended('nexus', 0), 'You win', 'You held the Nexus for 3 turns.'],
    [ended('nexus', 1), 'The computer wins', 'The computer held the Nexus for 3 turns.'],
    [ended('concede', 1), 'The computer wins', 'You gave up.'],
    [ended('concede', 0), 'You win', 'The computer gave up.'],
    [ended('cap', 0, 20, 10), 'You win', 'Round limit: your team has more health in total, 160 to 80.'],
    [ended('cap', 1, 10, 20), 'The computer wins', "Round limit: the computer's team has more health in total, 160 to 80."],
    [ended('cap', -1, 10, 10), 'Draw', 'Round limit: both teams have 80 health in total.'],
  ])('says who won and why', (state, headline, reason) => {
    const card = boardEndCard(state);
    expect(card.lines).toEqual([headline, reason, 'Enter or A: new game', 'Escape or B: menu']);
    expect(card.spoken).toBe(`Game over. ${headline}. ${reason} Enter or A for a new game, Escape or B for the menu.`);
    expect(card.spoken).not.toMatch(BANNED);
  });

  it('rounds health totals up', () => {
    expect(boardEndCard(ended('cap', -1, 0.2, 0.2)).lines[1]).toBe('Round limit: both teams have 2 health in total.');
  });
});

describe('boardEndLayout', () => {
  it('centres a panel and shrinks to a small view', () => {
    const card = boardEndCard(ended('wipe', 0));
    expect(boardEndLayout(card, 800, 600).rect).toEqual({ x: 190, y: 205, w: 420, h: 190 });
    expect(boardEndLayout(card, 300, 100).rect).toEqual({ x: 0, y: 0, w: 300, h: 100 });
    expect(boardEndLayout(card, 800, 600).lines).toEqual(card.lines);
  });
});

describe('endChoice', () => {
  it.each([['Enter'], ['NumpadEnter'], ['Space']])('%s starts a new game', (code) => {
    expect(endChoice([code], [])).toBe('new');
  });

  it('A starts a new game, B and Escape go to the menu', () => {
    expect(endChoice([], [0])).toBe('new');
    expect(endChoice([], [1])).toBe('menu');
    expect(endChoice(['Escape'], [])).toBe('menu');
  });

  it('anything else chooses nothing', () => {
    expect(endChoice(['KeyR', 'Backspace', 'ArrowUp', 'KeyQ'], [3, 8, 12])).toBeUndefined();
    expect(endChoice([], [])).toBeUndefined();
  });
});

describe('newGameSeed', () => {
  it('is a different seed each time', () => {
    for (const seed of [0, 1, 7, -1, 0x7fffffff]) expect(newBoardRun(newGameSeed(seed)).seed).not.toBe(seed);
  });
});
