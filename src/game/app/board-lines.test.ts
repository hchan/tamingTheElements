import { describe, expect, it } from 'vitest';
import { BOARD_ROSTER, type BoardBand, type BoardElement } from '../../core';
import { boardLine, isBoardMoveLine, type BoardLineEvent } from './board-lines';

const BANDS: readonly BoardBand[] = ['fire', 'water', 'air', 'earth', 'void'];
const BANNED = /classic|arcade|ruleset|capture/i;

function allEvents(): BoardLineEvent[] {
  const out: BoardLineEvent[] = [{ kind: 'concede', side: 0 }, { kind: 'concede', side: 1 }, { kind: 'pass' }, { kind: 'nexus-hold', turns: 1 }, { kind: 'nexus-hold', turns: 2 }];
  for (const winner of [0, 1] as const) {
    for (const endedBy of ['wipe', 'nexus', 'cap'] as const) out.push({ kind: 'win', endedBy, winner });
  }
  for (const yours of [true, false]) out.push({ kind: 'resumed', round: 4, yours });
  for (const h of BOARD_ROSTER) out.push({ kind: 'fight-won', winner: h.id, loser: 'pax', health: 12 });
  out.push({ kind: 'tie' });
  for (const band of BANDS) {
    out.push({ kind: 'cursor', band });
    for (const h of BOARD_ROSTER) {
      out.push({ kind: 'cursor', band, hero: h.id, health: h.maxHealth });
      out.push({ kind: 'step', hero: h.id, band });
      out.push({ kind: 'contest', attacker: h.id, defender: 'pax', band });
    }
  }
  for (const element of ['fire', 'water', 'air', 'earth'] as const satisfies readonly BoardElement[]) {
    for (const h of BOARD_ROSTER) out.push({ kind: 'power-point', element, hero: h.id });
  }
  for (const h of BOARD_ROSTER) {
    for (const [squares, contests] of [[0, 0], [1, 0], [6, 2]]) out.push({ kind: 'reach', hero: h.id, squares: squares ?? 0, contests: contests ?? 0 });
  }
  for (const h of BOARD_ROSTER) {
    for (const targets of [0, 1, 5]) out.push({ kind: 'selected', hero: h.id, targets });
  }
  return out;
}

describe('boardLine', () => {
  it('gives the expected line per event kind', () => {
    expect(boardLine({ kind: 'cursor', band: 'water', hero: 'kindrel', health: 85 })).toBe('Water square, Kindrel, 85 health.');
    expect(boardLine({ kind: 'cursor', band: 'void' })).toBe('The Nexus, empty.');
    expect(boardLine({ kind: 'selected', hero: 'fiara', targets: 3 })).toBe('Fiara selected, 3 targets.');
    expect(boardLine({ kind: 'step', hero: 'zephra', band: 'air' })).toBe('Zephra moves to air square.');
    expect(boardLine({ kind: 'contest', attacker: 'kindrel', defender: 'curomo', band: 'water' })).toBe('Kindrel attacks Curomo on water square.');
    expect(boardLine({ kind: 'reach', hero: 'fiara', squares: 6, contests: 2 })).toBe('Fiara can reach 6 squares, 2 with a fight.');
    expect(boardLine({ kind: 'reach', hero: 'fiara', squares: 6, contests: 0 })).toBe('Fiara can reach 6 squares.');
    expect(boardLine({ kind: 'reach', hero: 'fiara', squares: 1, contests: 1 })).toBe('Fiara can reach 1 square, 1 with a fight.');
    expect(boardLine({ kind: 'reach', hero: 'fiara', squares: 0, contests: 0 })).toBe('Fiara has nowhere to go.');
    expect(boardLine({ kind: 'pass' })).toBe('Turn passed.');
    expect(boardLine({ kind: 'nexus-hold', turns: 2 })).toBe('Nexus held for 2 turns of 3.');
    expect(boardLine({ kind: 'power-point', element: 'fire', hero: 'fiara' })).toBe('Fiara holds a fire power point, plus 1 reach.');
    expect(boardLine({ kind: 'power-point', element: 'air', hero: 'zephra' })).toBe('Zephra holds an air power point, plus 1 reach.');
    expect(boardLine({ kind: 'power-point', element: 'water', hero: 'kindrel' })).toBe('Kindrel holds a water power point and heals.');
    expect(boardLine({ kind: 'power-point', element: 'earth', hero: 'pax' })).toBe('Pax holds an earth power point and heals.');
    expect(boardLine({ kind: 'win', endedBy: 'wipe', winner: 0 })).toBe('Player one wins by wiping out the other team.');
    expect(boardLine({ kind: 'win', endedBy: 'nexus', winner: 1 })).toBe('Player two wins by holding the Nexus.');
    expect(boardLine({ kind: 'win', endedBy: 'cap', winner: 0 })).toBe('Player one wins at the round limit.');
  });

  it('names who won a fight and the health left, rounded up', () => {
    expect(boardLine({ kind: 'fight-won', winner: 'durrok', loser: 'lavax', health: 81.2 })).toBe('Durrok beats Lavax, 82 health left.');
  });

  it('greets a resumed game with the round and whose turn it is', () => {
    expect(boardLine({ kind: 'resumed', round: 4, yours: true })).toBe('Game resumed, round 4. Your turn.');
    expect(boardLine({ kind: 'resumed', round: 9, yours: false })).toBe("Game resumed, round 9. The computer's turn.");
  });

  it('says a tie is about the teams, not two heroes', () => {
    expect(boardLine({ kind: 'tie' })).toBe('Draw at the round limit, both teams have equal total health.');
  });

  it('names the conceding side and the winner', () => {
    expect(boardLine({ kind: 'concede', side: 0 })).toBe('Player one concedes, player two wins.');
    expect(boardLine({ kind: 'concede', side: 1 })).toBe('Player two concedes, player one wins.');
  });

  it('ends every line with a period', () => {
    for (const e of allEvents()) expect(boardLine(e), JSON.stringify(e)).toMatch(/\.$/);
  });

  it('never shows a banned word', () => {
    for (const e of allEvents()) expect(boardLine(e), JSON.stringify(e)).not.toMatch(BANNED);
  });

  it('gives the same line for the same event', () => {
    for (const e of allEvents()) expect(boardLine({ ...e })).toBe(boardLine(e));
  });

  it('tells a move line from every other line, also when joined with other sentences', () => {
    for (const e of allEvents()) expect(isBoardMoveLine(boardLine(e)), JSON.stringify(e)).toBe(e.kind === 'step');
    const step = boardLine({ kind: 'step', hero: 'pax', band: 'void' });
    expect(isBoardMoveLine(`${step} ${boardLine({ kind: 'nexus-hold', turns: 1 })}`)).toBe(true);
  });
});
