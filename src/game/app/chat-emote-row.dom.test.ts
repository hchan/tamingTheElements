// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { OnlineClient } from '../net/ws/online-client';
import { mountOnlineChat, type OnlineChat } from './online-chat';

class FakeClient {
  sent: string[] = [];
  onChat: () => void = () => undefined;
  onChatError: () => void = () => undefined;
  chatSupported(): boolean { return true; }
  sendChat(t: string): number { this.sent.push(t); return this.sent.length; }
}

let parent: HTMLElement;
let chat: OnlineChat;
let c: FakeClient;
const btns = (): HTMLButtonElement[] => [...parent.querySelectorAll<HTMLButtonElement>('#chatEmotes button')];

beforeEach(() => {
  parent = document.createElement('div');
  document.body.append(parent);
  c = new FakeClient();
  chat = mountOnlineChat(parent, () => 0);
  chat.attach(c as unknown as OnlineClient);
  chat.show('playing');
});
afterEach(() => {
  chat.destroy();
  document.body.replaceChildren();
});

describe('chat emote row', () => {
  it('renders labelled, focusable buttons in the chat panel', () => {
    expect(btns().map((b) => b.textContent)).toEqual(['GG', 'Nice!', 'Rematch?', 'Well played']);
    for (const b of btns()) {
      expect(b.getAttribute('aria-label')).toBeTruthy();
      expect(b.tabIndex).toBeGreaterThanOrEqual(0);
      expect(b.type).toBe('button');
    }
  });
  it('sends the emote as an ordinary chat line and shows it', () => {
    btns()[0]?.click();
    expect(c.sent).toEqual(['GG']);
    expect(parent.querySelector('#chatLog')?.textContent).toContain('GG');
  });
  it('disables the buttons while the chat input is disabled', () => {
    chat.reconnecting();
    expect(btns().every((b) => b.disabled)).toBe(true);
    chat.reconnected();
    expect(btns().every((b) => !b.disabled)).toBe(true);
  });
});
