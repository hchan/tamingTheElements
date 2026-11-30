import { describe, expect, it } from 'vitest';
import { CHAT_EMOTES, emoteText } from '../net/ws/chat-emotes';
import { chatEmoteButtons } from './chat-emote-buttons-model';

describe('chatEmoteButtons', () => {
  it('has one button per emote, in order, with unique ids', () => {
    const buttons = chatEmoteButtons();
    expect(buttons.map((b) => b.id)).toEqual(CHAT_EMOTES.map((e) => e.id));
    expect(new Set(buttons.map((b) => b.id)).size).toBe(buttons.length);
  });

  it('uses emoteText for the sent text and a non-empty label', () => {
    for (const b of chatEmoteButtons()) {
      expect(b.text).toBe(emoteText(b.id));
      expect(b.label.length).toBeGreaterThan(0);
    }
  });

  it('returns frozen descriptors', () => {
    for (const b of chatEmoteButtons()) expect(Object.isFrozen(b)).toBe(true);
  });
});
