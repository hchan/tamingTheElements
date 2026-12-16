// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OnlineClient } from '../net/ws/online-client';
import { chatEmoteButtons } from './chat-emote-buttons-model';
import { createChatEmoteRow } from './chat-emote-row';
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
      expect(b.getAttribute('aria-label')).toBe(`Say ${b.textContent}`);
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
    expect(btns().length).toBeGreaterThan(0);
    expect(btns().every((b) => b.disabled)).toBe(true);
    chat.reconnected();
    expect(btns().every((b) => !b.disabled)).toBe(true);
  });
});

describe('createChatEmoteRow (standalone)', () => {
  it('is a labelled group with one Say button per emote', () => {
    const { root } = createChatEmoteRow(() => undefined);
    expect(root.getAttribute('role')).toBe('group');
    expect(root.getAttribute('aria-label')).toBe('Quick chat');
    const model = chatEmoteButtons();
    const buttons = [...root.querySelectorAll('button')];
    expect(buttons).toHaveLength(model.length);
    model.forEach((m, i) => {
      expect(buttons[i]?.getAttribute('aria-label')).toBe(`Say ${m.text}`);
      expect(buttons[i]?.textContent).toBe(m.label);
    });
  });

  it('click calls onPick with the emote text', () => {
    const onPick = vi.fn();
    const { root } = createChatEmoteRow(onPick);
    root.querySelector('button')?.click();
    expect(onPick).toHaveBeenCalledExactlyOnceWith(chatEmoteButtons()[0]?.text);
  });

  it('setEnabled(false) disables every button, true re-enables', () => {
    const row = createChatEmoteRow(() => undefined);
    const buttons = [...row.root.querySelectorAll('button')];
    expect(buttons.length).toBeGreaterThan(0);
    row.setEnabled(false);
    expect(buttons.every((b) => b.disabled)).toBe(true);
    row.setEnabled(true);
    expect(buttons.every((b) => !b.disabled)).toBe(true);
  });
  it('setEnabled(false) moves focus to the root when a button is focused', () => {
    const row = createChatEmoteRow(() => undefined);
    document.body.append(row.root);
    const first = row.root.querySelector('button');
    first?.focus();
    expect(document.activeElement).toBe(first);
    row.setEnabled(false);
    expect(document.activeElement).toBe(row.root);
    expect(document.activeElement).not.toBe(document.body);
  });
});
