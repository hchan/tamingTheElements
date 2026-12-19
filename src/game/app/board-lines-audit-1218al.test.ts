import { describe, expect, it } from 'vitest';
import { boardLine } from './board-lines';

describe('boardLine audit 1218al', () => {
  it('cursor lines', () => {
    expect(boardLine({ kind: 'cursor', band: 'void' })).toBe('The Nexus, empty.');
    expect(boardLine({ kind: 'cursor', band: 'fire', hero: 'fiara' })).toBe('Fire square, Fiara, 0 health.');
    expect(boardLine({ kind: 'cursor', band: 'water', hero: 'fiara', health: 7 })).toBe('Water square, Fiara, 7 health.');
  });
  it('reach lines', () => {
    expect(boardLine({ kind: 'reach', hero: 'fiara', squares: 0, contests: 2 })).toBe('Fiara has nowhere to go.');
    expect(boardLine({ kind: 'reach', hero: 'fiara', squares: 1, contests: 0 })).toBe('Fiara can reach 1 square.');
    expect(boardLine({ kind: 'reach', hero: 'fiara', squares: 3, contests: 2 })).toBe('Fiara can reach 3 squares, 2 with a fight.');
  });
  it('power point articles and effects', () => {
    expect(boardLine({ kind: 'power-point', element: 'air', hero: 'x' })).toBe('X holds an air power point, plus 1 reach.');
    expect(boardLine({ kind: 'power-point', element: 'fire', hero: 'x' })).toBe('X holds a fire power point, plus 1 reach.');
    expect(boardLine({ kind: 'power-point', element: 'earth', hero: 'x' })).toBe('X holds an earth power point and heals.');
    expect(boardLine({ kind: 'power-point', element: 'water', hero: 'x' })).toBe('X holds a water power point and heals.');
  });
  it('misc lines', () => {
    expect(boardLine({ kind: 'nexus-hold', turns: 1 })).toBe('Nexus held for 1 turn of 3.');
    expect(boardLine({ kind: 'selected', hero: 'x', targets: 2 })).toBe('X selected, 2 targets.');
    expect(boardLine({ kind: 'step', hero: 'x', band: 'void' })).toBe('X moves to the Nexus.');
    expect(boardLine({ kind: 'contest', attacker: 'a', defender: 'b', band: 'air' })).toBe('A attacks B on air square.');
    expect(boardLine({ kind: 'concede', side: 0 })).toBe('Player one concedes, player two wins.');
    expect(boardLine({ kind: 'concede', side: 1 })).toBe('Player two concedes, player one wins.');
  });
  it('win lines', () => {
    expect(boardLine({ kind: 'win', endedBy: 'wipe', winner: 1 })).toBe('Player two wins by wiping out the other team.');
    expect(boardLine({ kind: 'win', endedBy: 'nexus', winner: 0 })).toBe('Player one wins by holding the Nexus.');
    expect(boardLine({ kind: 'win', endedBy: 'concede', winner: 0 })).toBe('Player one wins by concession.');
    expect(boardLine({ kind: 'win', endedBy: 'rounds' as never, winner: 1 })).toBe('Player two wins at the round limit.');
  });
});
