// The Chat setting of the online screen: Everyone / Emotes only / Off, applied through OnlineChat.setPrefs.
import type { ChatPrefs } from '../net/ws/chat-prefs';
import { el } from '@ui/dom';
import type { OnlineChat } from './online-chat';

export type ChatMode = 'everyone' | 'emotes' | 'off';

const CHAT_MODE_LABELS: Readonly<Record<ChatMode, string>> = {
  everyone: 'Everyone',
  emotes: 'Emotes only',
  off: 'Off',
};

const CHAT_MODE_HINTS: Readonly<Record<ChatMode, string>> = {
  everyone: 'You will see and send all messages.',
  emotes: 'You will only see and send emotes, not text messages.',
  off: 'Chat is off. You will not see or send messages.',
};

export const chatModeOf = (p: ChatPrefs): ChatMode => (!p.chatOn ? 'off' : p.emotesOnly ? 'emotes' : 'everyone');

export const prefsForMode = (p: ChatPrefs, m: ChatMode): ChatPrefs => ({
  ...p,
  chatOn: m !== 'off',
  emotesOnly: m === 'emotes',
});

/** A labelled select row (existing settingsOption class) bound to the chat prefs. */
export function createChatSetting(chat: OnlineChat): HTMLElement {
  const row = el('div', 'settingsOption');
  row.id = 'quickChatSetting';
  const lab = el('label', undefined, 'Chat');
  const sel = el('select');
  sel.id = 'quickChatMode';
  lab.htmlFor = sel.id;
  for (const m of Object.keys(CHAT_MODE_LABELS) as ChatMode[]) {
    const o = el('option', undefined, CHAT_MODE_LABELS[m]);
    o.value = m;
    sel.append(o);
  }
  sel.value = chatModeOf(chat.prefs());
  sel.addEventListener('change', () => { chat.setPrefs(prefsForMode(chat.prefs(), sel.value as ChatMode)); });
  const hint = document.createElement('div');
  hint.id = 'quickChatHint';
  hint.setAttribute('role', 'status');
  sel.setAttribute('aria-describedby', hint.id);
  const showHint = (): void => { hint.textContent = CHAT_MODE_HINTS[sel.value as ChatMode]; };
  showHint();
  sel.addEventListener('change', showHint);
  chat.onStoredPrefs(() => {
    sel.value = chatModeOf(chat.prefs());
    showHint();
  });
  row.append(lab, ' ', sel, hint);
  return row;
}
