/** Preset chat emotes. Pure data: they are sent later as ordinary chat lines (no protocol change). */
export interface ChatEmote {
  readonly id: string;
  readonly text: string;
}

export const CHAT_EMOTES: readonly ChatEmote[] = Object.freeze([
  Object.freeze({ id: 'gg', text: 'GG' }),
  Object.freeze({ id: 'nice', text: 'Nice!' }),
  Object.freeze({ id: 'rematch', text: 'Rematch?' }),
  Object.freeze({ id: 'wp', text: 'Well played' }),
]);

/** The chat text for an emote id, or undefined for an unknown id. */
export function emoteText(id: string): string | undefined {
  return CHAT_EMOTES.find((e) => e.id === id)?.text;
}
