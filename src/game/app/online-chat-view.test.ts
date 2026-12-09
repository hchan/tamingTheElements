import { describe, expect, it } from 'vitest';
import { CHAT_MAX_BYTES, countLook, unreadLook } from './online-chat-view';

describe('unreadLook', () => {
  it('shows no badge and a plain label at 0', () => {
    expect(unreadLook(0)).toEqual({ badge: '', label: 'Chat' });
  });
  it('shows the count for 1 and 9', () => {
    expect(unreadLook(1)).toEqual({ badge: '1', label: 'Chat, 1 unread' });
    expect(unreadLook(9)).toEqual({ badge: '9', label: 'Chat, 9 unread' });
  });
  it('caps the badge at 9+ but keeps the real count in the label', () => {
    expect(unreadLook(10)).toEqual({ badge: '9+', label: 'Chat, 10 unread' });
  });
});

describe('countLook', () => {
  it('disables send for empty and whitespace-only text', () => {
    expect(countLook('', true)).toEqual({ text: `0/${String(CHAT_MAX_BYTES)}`, over: false, sendDisabled: true });
    expect(countLook('  \n', true).sendDisabled).toBe(true);
  });
  it('allows exactly CHAT_MAX_BYTES bytes and flags one more as over', () => {
    const ok = countLook('a'.repeat(CHAT_MAX_BYTES), true);
    expect(ok).toEqual({
      text: `${String(CHAT_MAX_BYTES)}/${String(CHAT_MAX_BYTES)}`,
      over: false,
      sendDisabled: false,
    });
    const over = countLook('a'.repeat(CHAT_MAX_BYTES + 1), true);
    expect(over.over).toBe(true);
    expect(over.sendDisabled).toBe(true);
    expect(over.text).toBe(`${String(CHAT_MAX_BYTES + 1)}/${String(CHAT_MAX_BYTES)}`);
  });
  it('counts UTF-8 bytes, not characters', () => {
    const look = countLook('é€😀', true);
    expect(look.text).toBe(`9/${String(CHAT_MAX_BYTES)}`);
    expect(look.sendDisabled).toBe(false);
  });
  it('disables send when the input is disabled, without flagging over', () => {
    expect(countLook('hi', false)).toEqual({ text: `2/${String(CHAT_MAX_BYTES)}`, over: false, sendDisabled: true });
  });
});
