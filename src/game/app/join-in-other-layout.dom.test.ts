// @vitest-environment happy-dom
/** Dvorak prints J on the physical C key, the default Snag key: Player 1 snagging must not open the friend's hero picker. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_BINDINGS, setBindings } from '../platform/input/bindings';
import { watchKeyLayout } from '../platform/input/key-layout';
import { DEFAULT_PICK } from './arcade-pick';
import { JOIN_IN_ID, mountJoinIn } from './join-in-screen';

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const off of cleanups.splice(0)) off();
  setBindings(DEFAULT_BINDINGS);
  document.body.replaceChildren();
});

function join() {
  setBindings(DEFAULT_BINDINGS);
  const host = document.createElement('div');
  document.body.append(host);
  cleanups.push(mountJoinIn(host, [DEFAULT_PICK.player, DEFAULT_PICK.enemy], (h) => h, vi.fn()));
  const root = (): HTMLElement | null => host.querySelector<HTMLElement>(`#${JOIN_IN_ID}`);
  return { prompt: () => root()?.textContent ?? '', tiles: () => root()?.querySelectorAll('button').length ?? 0 };
}
const press = (code: string, key: string): void => {
  document.body.dispatchEvent(new KeyboardEvent('keydown', { code, key, bubbles: true, cancelable: true }));
};

describe('join-in on a Dvorak keyboard', () => {
  it('a key Player 1 has bound never opens the picker, whatever letter it types', () => {
    const j = join();
    press('KeyC', 'j');
    expect(j.tiles()).toBe(0);
  });

  it('once the layout is known, the prompt names a letter Player 1 does not press, and that letter opens', () => {
    const layout = new Map([['KeyC', 'j'], ['KeyN', 'b']]);
    watchKeyLayout({ addEventListener: () => undefined, navigator: { keyboard: { getLayoutMap: () => Promise.resolve(layout) } } }, undefined);
    return Promise.resolve().then(() => {
      const j = join();
      expect(j.prompt()).toContain('(B');
      press('KeyN', 'b');
      expect(j.tiles()).toBeGreaterThan(0);
    });
  });
});
