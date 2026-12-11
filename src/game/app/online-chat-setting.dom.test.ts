// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_CHAT_PREFS } from '../net/ws/chat-prefs';
import { mountOnlineChat } from './online-chat';
import { chatModeOf, createChatSetting, prefsForMode } from './online-chat-setting';

afterEach(() => { document.body.replaceChildren(); });

describe('chat setting', () => {
  it('maps modes to prefs and back', () => {
    for (const m of ['everyone', 'emotes', 'off'] as const) expect(chatModeOf(prefsForMode(DEFAULT_CHAT_PREFS, m))).toBe(m);
  });
  it('the select calls setPrefs', () => {
    const parent = document.createElement('div');
    document.body.append(parent);
    const chat = mountOnlineChat(parent, () => 0);
    const row = createChatSetting(chat);
    parent.append(row);
    const sel = row.querySelector('select') as HTMLSelectElement;
    expect([...sel.options].map((o) => o.textContent)).toEqual(['Everyone', 'Emotes only', 'Off']);
    sel.value = 'emotes';
    sel.dispatchEvent(new Event('change'));
    expect(chat.prefs().emotesOnly).toBe(true);
    sel.value = 'off';
    sel.dispatchEvent(new Event('change'));
    expect(chat.prefs().chatOn).toBe(false);
    chat.destroy();
  });
  it('shows a hint per mode linked by aria-describedby', () => {
    const parent = document.createElement('div');
    document.body.append(parent);
    const chat = mountOnlineChat(parent, () => 0);
    const row = createChatSetting(chat);
    parent.append(row);
    const sel = row.querySelector('select') as HTMLSelectElement;
    const hintText = (): string => document.getElementById(sel.getAttribute('aria-describedby') ?? '')?.textContent ?? '';
    expect(hintText()).not.toBe('');
    sel.value = 'off';
    sel.dispatchEvent(new Event('change'));
    expect(hintText()).toMatch(/off/i);
    sel.value = 'emotes';
    sel.dispatchEvent(new Event('change'));
    expect(hintText()).toMatch(/emote/i);
    chat.destroy();
  });
});
