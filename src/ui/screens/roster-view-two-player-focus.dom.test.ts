// @vitest-environment happy-dom
/** Two players on one hero picker: keyboard focus is Player 1's (Enter presses it), so Player 2's cursor never takes it. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { change, key, mount, sel } from './arcade-versus-kit';

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

const tiles = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.heroTile')];
const under = (side: 1 | 2): HTMLElement | undefined => tiles().find((t) => t.classList.contains(`vsCursor${String(side)}`));

describe('two players on the hero picker', () => {
  it("Player 2 moving their cursor leaves Player 1's focused tile, so Enter still presses Player 1's hero", () => {
    mount();
    change(sel('arcadeMode'), 'local');
    const scrolled = vi.spyOn(HTMLElement.prototype, 'scrollIntoView');
    key('KeyD');
    const mine = under(1);
    key('KeyL');
    key('KeyL');
    expect(under(2)).not.toBe(mine);
    expect(document.activeElement).toBe(mine);
    expect(under(1)).toBe(mine);
    expect(scrolled.mock.contexts.at(-1)).toBe(under(2)); // Player 2's tile is still brought into view
  });

  it('Player 2 moving their cursor leaves focus on the Fight button', () => {
    mount();
    change(sel('arcadeMode'), 'local');
    const fight = document.getElementById('arcadeStart');
    fight?.focus();
    key('KeyJ');
    expect(document.activeElement).toBe(fight);
  });
});
