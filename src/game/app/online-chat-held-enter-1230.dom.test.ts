// @vitest-environment happy-dom
import { afterEach, expect, it } from 'vitest';
import type { OnlineClient } from '../net/ws/online-client';
import { getBindings, setBindings } from '../platform/input/bindings';
import { mountOnlineChat } from './online-chat';

const before = getBindings();
afterEach(() => { setBindings(before); document.body.replaceChildren(); });

it('a held Enter that opened the chat in a fight keeps the keys in the chat box', () => {
  setBindings({ ...before, slot2: ['KeyK'] }); // Enter opens chat only when the player has unbound it
  const chat = mountOnlineChat(document.body, () => 0);
  chat.attach({ chatSupported: () => true, sendChat: () => undefined } as unknown as OnlineClient);
  chat.show('playing');
  const press = (target: EventTarget, repeat: boolean): void => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', repeat, bubbles: true, cancelable: true }));
  };
  press(document.body, false);
  const input = document.getElementById('chatInput') as HTMLElement;
  expect(document.activeElement).toBe(input);
  press(input, true);
  expect(document.activeElement).toBe(input);
  press(input, false); // a fresh press on the empty box still leaves it
  expect(document.activeElement).not.toBe(input);
  chat.destroy();
});
