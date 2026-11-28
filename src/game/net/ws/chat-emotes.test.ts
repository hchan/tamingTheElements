import { describe, expect, it } from 'vitest';
import { CHAT_EMOTES, emoteText } from './chat-emotes';
import { maskRude } from './chat-filter';
import { CHAT_MAX_BYTES, sanitizeOutgoing, validateChatText } from './chat-rules';

const FORBIDDEN = /classic|arcade|ruleset|capture/i;

describe('chat-emotes', () => {
  it('has four frozen emotes with unique ids', () => {
    expect(CHAT_EMOTES.map((e) => e.text)).toEqual(['GG', 'Nice!', 'Rematch?', 'Well played']);
    expect(new Set(CHAT_EMOTES.map((e) => e.id)).size).toBe(CHAT_EMOTES.length);
    expect(Object.isFrozen(CHAT_EMOTES)).toBe(true);
    for (const e of CHAT_EMOTES) expect(Object.isFrozen(e)).toBe(true);
  });

  it('emoteText maps ids and rejects unknown ones', () => {
    expect(emoteText('gg')).toBe('GG');
    expect(emoteText('nope')).toBeUndefined();
  });

  for (const e of CHAT_EMOTES) {
    it(`${e.id} is a valid, clean chat line`, () => {
      const bytes = new TextEncoder().encode(e.text);
      expect(bytes.length).toBeLessThanOrEqual(CHAT_MAX_BYTES);
      expect(validateChatText(bytes, 0, bytes.length)).toBe(true);
      expect(sanitizeOutgoing(e.text)).toBe(e.text);
      expect(maskRude(e.text)).toBe(e.text);
      expect(FORBIDDEN.test(e.text)).toBe(false);
    });
  }
});
