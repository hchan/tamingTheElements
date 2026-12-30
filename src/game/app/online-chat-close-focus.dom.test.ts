// @vitest-environment happy-dom
// Closing the Online chat outside a fight keeps the keyboard on the Chat button, and Escape there (pad B too) still leaves
// the screen; in a fight the keys go to the fighter and Escape on the dock never reaches the screen's Back.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installMenuKeys } from '@ui/keyboard';
import type { OnlineClient } from '../net/ws/online-client';
import { mountOnlineChat, type OnlineChat } from './online-chat';
import { memoryStorage, q } from './online-quick-kit';

class FakeClient {
  chatSupported(): boolean { return true; }
  sendChat(): number { return 0; }
  onChat = (): void => undefined;
  onChatError = (): void => undefined;
}

let chat: OnlineChat;
let parent: HTMLElement;
let off: () => void;
const navigate = vi.fn();
const byId = (id: string): HTMLElement => q(parent, id);
const escape = (): void => {
  (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
};

beforeEach(() => {
  navigate.mockClear();
  parent = document.createElement('div');
  document.body.append(parent);
  off = installMenuKeys(document, () => 'online', navigate);
  chat = mountOnlineChat(parent, () => 0, undefined, { storage: memoryStorage() });
  chat.attach(new FakeClient() as unknown as OnlineClient);
});
afterEach(() => {
  off();
  chat.destroy();
  document.body.replaceChildren();
});

describe('Online chat: closing it', () => {
  it('Escape in the message box closes the chat onto its button, and the next Escape leaves', () => {
    chat.show('ended');
    byId('chatToggle').click();
    byId('chatInput').focus();
    escape();
    expect(byId('chatToggle').getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(byId('chatToggle'));
    expect(navigate).not.toHaveBeenCalled();
    escape();
    expect(navigate).toHaveBeenCalledExactlyOnceWith('#main');
  });

  it('the Chat button pressed to close keeps the keys', () => {
    chat.show('ended');
    byId('chatToggle').focus();
    byId('chatToggle').click();
    byId('chatToggle').click();
    expect(document.activeElement).toBe(byId('chatToggle'));
  });

  it('in a fight the keys leave the dock, and Escape on it never leaves the match', () => {
    chat.show('playing');
    byId('chatToggle').click();
    byId('chatInput').focus();
    escape();
    expect(document.activeElement).toBe(document.body);
    byId('chatToggle').focus();
    escape();
    expect(navigate).not.toHaveBeenCalled();
  });
});
