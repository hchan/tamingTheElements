// DOM row of preset-emote buttons for the chat dock. Presses go out as ordinary chat lines (no protocol change).
import { el } from '@ui/dom';
import { chatEmoteButtons } from './chat-emote-buttons-model';

export interface ChatEmoteRow {
  readonly root: HTMLElement;
  setEnabled(enabled: boolean): void;
}

export function createChatEmoteRow(onPick: (text: string) => void): ChatEmoteRow {
  const root = el('div', 'chat-emotes');
  root.id = 'chatEmotes';
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Quick chat');
  const buttons = chatEmoteButtons().map((b) => {
    const e = el('button', 'chat-emote', b.label);
    e.type = 'button';
    e.dataset.emote = b.id;
    e.setAttribute('aria-label', `Say ${b.text}`);
    e.addEventListener('click', () => { onPick(b.text); });
    return e;
  });
  root.append(...buttons);
  return {
    root,
    setEnabled(enabled) {
      if (!enabled && buttons.includes(document.activeElement as HTMLButtonElement)) {
        root.tabIndex = -1;
        root.focus();
      }
      for (const b of buttons) b.disabled = !enabled;
    },
  };
}
