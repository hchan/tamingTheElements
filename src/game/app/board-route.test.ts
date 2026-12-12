import { describe, expect, it } from 'vitest';
import { routeForStart } from './board-route';

describe('routeForStart', () => {
  it('opens the board only with the flag on and the toggle ticked', () => {
    expect(routeForStart({ board: true }, { boardMenu: true })).toBe('board');
  });
  it('keeps the fight when the toggle is unticked or absent', () => {
    expect(routeForStart({ board: false }, { boardMenu: true })).toBe('fight');
    expect(routeForStart({}, { boardMenu: true })).toBe('fight');
  });
  it('keeps the fight while the flag is off, whatever the value says', () => {
    expect(routeForStart({ board: true }, { boardMenu: false })).toBe('fight');
  });
});
