// @vitest-environment happy-dom
/**
 * Dvorak in a browser with no layout map (Firefox, Safari): nothing is known until a key is pressed. The prompted J is then
 * Player 1's Snag key, so the refused press must move the prompt to a letter that does join.
 */
import { afterEach, expect, it, vi } from 'vitest';
import { DEFAULT_BINDINGS, setBindings } from '../platform/input/bindings';
import { watchKeyLayout } from '../platform/input/key-layout';
import { DEFAULT_PICK } from './arcade-pick';
import { JOIN_IN_ID, mountJoinIn } from './join-in-screen';

let off: (() => void) | undefined;
afterEach(() => {
  off?.();
  document.body.replaceChildren();
});

const press = (code: string, key: string): void => {
  document.body.dispatchEvent(new KeyboardEvent('keydown', { code, key, bubbles: true, cancelable: true }));
};

it('the refused J press teaches the layout, and the prompt then names a letter that joins', () => {
  setBindings(DEFAULT_BINDINGS);
  watchKeyLayout(window, undefined);
  const host = document.createElement('div');
  document.body.append(host);
  off = mountJoinIn(host, [DEFAULT_PICK.player, DEFAULT_PICK.enemy], (h) => h, vi.fn());
  const root = (): HTMLElement | null => host.querySelector<HTMLElement>(`#${JOIN_IN_ID}`);
  expect(root()?.textContent).toContain('(J');
  press('KeyC', 'j');
  expect(root()?.querySelectorAll('button')).toHaveLength(0);
  expect(root()?.textContent).toContain('(B');
  press('KeyN', 'b');
  expect(root()?.querySelectorAll('button').length).toBeGreaterThan(0);
});
