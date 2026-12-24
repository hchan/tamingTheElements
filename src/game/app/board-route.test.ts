import { describe, expect, it } from 'vitest';
import { routeForStart } from './board-route';

describe('routeForStart', () => {
  it('opens the board with the toggle ticked, with no flag', () => {
    expect(routeForStart({ board: true })).toBe('board');
  });
  it('keeps the fight when the toggle is unticked or absent', () => {
    expect(routeForStart({ board: false })).toBe('fight');
    expect(routeForStart({})).toBe('fight');
  });
});
