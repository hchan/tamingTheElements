// The Chat setting of the online screen: Everyone / Emotes only / Off, applied through OnlineChat.setPrefs.
import type { ChatPrefs } from '../net/ws/chat-prefs';
import type { OnlineChat } from './online-chat';

export type ChatMode = 'everyone' | 'emotes' | 'off';

export const CHAT_MODE_LABELS: Readonly<Record<ChatMode, string>> = {
  everyone: 'Everyone',
  emotes: 'Emotes only',
  off: 'Off',
};

export const chatModeOf = (p: ChatPrefs): ChatMode => (!p.chatOn ? 'off' : p.emotesOnly ? 'emotes' : 'everyone');

export const prefsForMode = (p: ChatPrefs, m: ChatMode): ChatPrefs => ({
  ...p,
  chatOn: m !== 'off',
  emotesOnly: m === 'emotes',
});

/** A labelled select row (existing settingsOption class) bound to the chat prefs. */
export function createChatSetting(chat: OnlineChat): HTMLElement {
  const row = document.createElement('div');
  row.className = 'settingsOption';
  row.id = 'quickChatSetting';
  const lab = document.createElement('label');
  lab.textContent = 'Chat';
  const sel = document.createElement('select');
  sel.id = 'quickChatMode';
  lab.htmlFor = sel.id;
  for (const m of Object.keys(CHAT_MODE_LABELS) as ChatMode[]) {
    const o = document.createElement('option');
    o.value = m;
    o.textContent = CHAT_MODE_LABELS[m];
    sel.append(o);
  }
  sel.value = chatModeOf(chat.prefs());
  sel.addEventListener('change', () => { chat.setPrefs(prefsForMode(chat.prefs(), sel.value as ChatMode)); });
  row.append(lab, ' ', sel);
  return row;
}
