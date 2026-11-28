import { CHAT_EMOTES, emoteText } from '../net/ws/chat-emotes';

/** A view-agnostic descriptor for one preset-emote button. */
export interface ChatEmoteButton {
  readonly id: string;
  readonly label: string;
  /** The chat line sent when the button is pressed (from emoteText). */
  readonly text: string;
}

/** One button per preset emote, in CHAT_EMOTES order. The label is the chat text. */
export function chatEmoteButtons(): readonly ChatEmoteButton[] {
  return CHAT_EMOTES.map((e) => {
    const text = emoteText(e.id) ?? e.text;
    return Object.freeze({ id: e.id, label: text, text });
  });
}
