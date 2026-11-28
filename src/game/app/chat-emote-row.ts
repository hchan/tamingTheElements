// DOM row of preset-emote buttons for the chat dock. Presses go out as ordinary chat lines (no protocol change).
import { chatEmoteButtons } from './chat-emote-buttons-model';

export interface ChatEmoteRow {
  readonly root: HTMLElement;
  setEnabled(enabled: boolean): void;
}

export function createChatEmoteRow(onPick: (text: string) => void): ChatEmoteRow {
  const root = document.createElement('div');
  root.id = 'chatEmotes';
  root.className = 'chat-emotes';
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Quick chat');
  const buttons = chatEmoteButtons().map((b) => {
    const e = document.createElement('button');
    e.type = 'button';
    e.className = 'chat-emote';
    e.dataset.emote = b.id;
    e.textContent = b.label;
    e.setAttribute('aria-label', `Say ${b.text}`);
    e.addEventListener('click', () => { onPick(b.text); });
    return e;
  });
  root.append(...buttons);
  return {
    root,
    setEnabled(enabled) {
      for (const b of buttons) b.disabled = !enabled;
    },
  };
}
