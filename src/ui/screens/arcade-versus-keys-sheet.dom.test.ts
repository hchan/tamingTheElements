// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_BINDINGS, setBindings } from '../../game/platform/input/bindings';
import { change, mount, sel } from './arcade-versus-kit';

// The "Keys for two players" sheet must name the keys Player 1 really has (Key Bindings), not a copy of old defaults.

afterEach(() => {
  setBindings(DEFAULT_BINDINGS);
  document.body.replaceChildren();
});

function sheet(player: 'first-child' | 'nth-child(2)'): Record<string, string> {
  return Object.fromEntries(
    [...document.querySelectorAll(`#arcadeLocalHelp .vsKeysPlayer:${player} .vsKeyList > div`)].map((row) => [
      row.querySelector('dt')?.textContent ?? '',
      row.querySelector('dd')?.textContent ?? '',
    ]),
  );
}

function p1(): Record<string, string> {
  mount();
  change(sel('arcadeMode'), 'local');
  return sheet('first-child');
}

describe('Player 1 key sheet', () => {
  it('shows the default keys, the tags on 9 and 0 (3 is the Trap, 4 is Weather)', () => {
    expect(p1()).toEqual({
      Move: 'W A S D', Attack: 'Space', '2nd attack': 'Enter', Dash: 'E', Guard: 'Q', Super: 'X', Weather: 'R',
      Charge: 'H', Trap: 'Z', Element: 'V', Cleanse: '=', Run: '`', 'Bench Heal': '[', Tag: '9', 'Tag 2': '0',
    });
  });

  it("shows Player 2's Cleanse, Run and Bench Heal keys too", () => {
    p1();
    expect(sheet('nth-child(2)')).toMatchObject({ Cleanse: "'", Run: '/', 'Bench Heal': ']' });
  });

  it('shows rebound keys, and "unbound" for an action with no key', () => {
    setBindings({ ...DEFAULT_BINDINGS, dash: ['KeyP'], slot1: ['KeyJ'], guard: [], up: ['KeyY'] });
    expect(p1()).toMatchObject({ Move: 'Y A S D', Attack: 'J', Dash: 'P', Guard: 'unbound' });
  });
});
