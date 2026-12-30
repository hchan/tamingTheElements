// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountOnlineChat, type OnlineChat } from './online-chat';

/** A full or blocked storage cannot keep the Chat choice, but it must hold while the page stays open, as the other device settings do. */
const chats: OnlineChat[] = [];
const mount = (): OnlineChat => {
  const chat = mountOnlineChat(document.body, () => 0);
  chats.push(chat);
  return chat;
};

afterEach(() => {
  for (const c of chats.splice(0)) c.destroy();
  vi.restoreAllMocks();
  localStorage.clear();
  document.body.replaceChildren();
});

describe('Chat choice while storage refuses', () => {
  it('stays off on the next Online screen when storage is full', () => {
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    const first = mount();
    first.setPrefs({ ...first.prefs(), chatOn: false });
    expect(mount().prefs().chatOn).toBe(false);
  });

  it('stays on "emotes only" on the next Online screen when storage is blocked', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new Error('blocked'); });
    const first = mount();
    first.setPrefs({ ...first.prefs(), emotesOnly: true });
    expect(mount().prefs().emotesOnly).toBe(true);
  });
});
