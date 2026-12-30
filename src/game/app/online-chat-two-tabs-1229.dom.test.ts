// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { CHAT_PREFS_KEY, DEFAULT_CHAT_PREFS, saveChatPrefs } from '../net/ws/chat-prefs';
import { mountOnlineChat } from './online-chat';
import { createChatSetting } from './online-chat-setting';

afterEach(() => {
  document.body.replaceChildren();
  localStorage.clear();
});

/** What a second tab's Chat choice does to this one: the stored value changes, then the browser says so. */
function otherTab(chatOn: boolean, emotesOnly: boolean): void {
  saveChatPrefs(localStorage, { ...DEFAULT_CHAT_PREFS, chatOn, emotesOnly });
  window.dispatchEvent(new StorageEvent('storage', { key: CHAT_PREFS_KEY }));
}

function mount() {
  const parent = document.createElement('div');
  document.body.append(parent);
  const chat = mountOnlineChat(parent, () => 0);
  parent.append(createChatSetting(chat));
  const sel = parent.querySelector('select') as HTMLSelectElement;
  const hint = (): string => parent.querySelector('#quickChatHint')?.textContent ?? '';
  return { chat, sel, hint };
}

describe('Chat changed in a second tab', () => {
  it('applies to the open Online screen, its select and its hint', () => {
    const { chat, sel, hint } = mount();
    otherTab(false, false);
    expect(chat.prefs().chatOn).toBe(false);
    expect(sel.value).toBe('off');
    expect(hint()).toMatch(/off/i);
    otherTab(true, true);
    expect(sel.value).toBe('emotes');
    expect(chat.prefs().emotesOnly).toBe(true);
    chat.destroy();
  });
  it('is no longer followed after the screen is left', () => {
    const { chat } = mount();
    chat.destroy();
    otherTab(false, false);
    expect(chat.prefs().chatOn).toBe(true);
  });
});
