import { describe, expect, it } from 'vitest';
import {
  CHAT_PREFS_KEY,
  DEFAULT_CHAT_PREFS,
  MUTE_LIST_CAP,
  isMuted,
  loadChatPrefs,
  mutePeer,
  normalizePrefs,
  saveChatPrefs,
  setChatOn,
  setEmotesOnly,
  unmutePeer,
  type PrefsStorage,
} from './chat-prefs';

function mem(init?: string): PrefsStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  if (init !== undefined) data.set(CHAT_PREFS_KEY, init);
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

describe('chat-prefs', () => {
  it('defaults when storage is empty or absent', () => {
    expect(loadChatPrefs(mem())).toEqual(DEFAULT_CHAT_PREFS);
    expect(loadChatPrefs(undefined)).toEqual(DEFAULT_CHAT_PREFS);
  });

  it('round-trips through storage under tte.chatPrefs', () => {
    const s = mem();
    const p = mutePeer(setEmotesOnly(setChatOn(DEFAULT_CHAT_PREFS, false), true), 'a');
    expect(saveChatPrefs(s, p)).toBe(true);
    expect(s.data.has('tte.chatPrefs')).toBe(true);
    expect(loadChatPrefs(s)).toEqual({ chatOn: false, emotesOnly: true, muted: ['a'] });
  });

  it('corrupt data never throws and yields defaults', () => {
    for (const bad of ['{', 'null', '42', '"x"', '[]']) {
      expect(loadChatPrefs(mem(bad))).toEqual(DEFAULT_CHAT_PREFS);
    }
    const throwing: PrefsStorage = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('quota');
      },
    };
    expect(loadChatPrefs(throwing)).toEqual(DEFAULT_CHAT_PREFS);
    expect(saveChatPrefs(throwing, DEFAULT_CHAT_PREFS)).toBe(false);
    expect(saveChatPrefs(undefined, DEFAULT_CHAT_PREFS)).toBe(false);
  });

  it('normalizes wrong field types, duplicates and oversize lists', () => {
    const many = Array.from({ length: MUTE_LIST_CAP + 20 }, (_, i) => 'p' + String(i));
    const p = normalizePrefs({ chatOn: 'yes', emotesOnly: 1, muted: ['a', 'a', 7, '', ...many] });
    expect(p.chatOn).toBe(true);
    expect(p.emotesOnly).toBe(false);
    expect(p.muted.length).toBe(MUTE_LIST_CAP);
    expect(p.muted[0]).toBe('a');
  });

  it('mute list is capped, drops oldest, dedupes, and unmutes', () => {
    let p = DEFAULT_CHAT_PREFS;
    for (let i = 0; i < MUTE_LIST_CAP + 1; i++) p = mutePeer(p, 'p' + String(i));
    expect(p.muted.length).toBe(MUTE_LIST_CAP);
    expect(isMuted(p, 'p0')).toBe(false);
    expect(isMuted(p, 'p' + String(MUTE_LIST_CAP))).toBe(true);
    expect(mutePeer(p, 'p1')).toBe(p);
    expect(isMuted(unmutePeer(p, 'p1'), 'p1')).toBe(false);
    expect(unmutePeer(p, 'zzz')).toBe(p);
    expect(mutePeer(DEFAULT_CHAT_PREFS, '')).toBe(DEFAULT_CHAT_PREFS);
  });

  it('setters do not mutate the input', () => {
    const p = setChatOn(DEFAULT_CHAT_PREFS, false);
    expect(DEFAULT_CHAT_PREFS.chatOn).toBe(true);
    expect(p.chatOn).toBe(false);
  });
});
