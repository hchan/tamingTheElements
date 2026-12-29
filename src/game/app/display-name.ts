// Anonymous display name: chosen once, kept in localStorage, screened with the chat wordlist. Storage and rng are injected.
import { maskRude } from '../net/ws/chat-filter';
import { LOBBY_NAME_MAX, nameBytes } from '../net/ws/lobby-protocol';
import { NAME_MAX, NAME_MIN, NAME_STORAGE_KEY, type NameStorage } from '../net/ws/display-name';

export { NAME_MAX, NAME_MIN, type NameStorage };
export const DISPLAY_NAME_KEY = NAME_STORAGE_KEY;

const ADJ = ['Brave', 'Swift', 'Quiet', 'Bright', 'Wild', 'Calm', 'Bold', 'Lucky'] as const;
const NOUN = ['Ember', 'Tide', 'Gust', 'Stone', 'Spark', 'Wave', 'Breeze', 'Boulder'] as const;

export type NameCheck = { ok: true; name: string } | { ok: false; reason: 'short' | 'long' | 'chars' | 'rude' };

/**
 * A letter with up to three combining marks (Hindi, Thai and others write vowels that way), a digit, a space, _ or -.
 */
const NAME_CHARS = /^(?:\p{L}\p{M}{0,3}|[\p{N} _-])+$/u;

/** Letters that draw nothing (the Hangul fillers, such as U+3164): a name of them looks empty. */
const BLANK_LETTER = /(?=\p{L})\p{Default_Ignorable_Code_Point}/u;

/** Trim, compose, collapse spaces, then check length, characters and the rude-word list. */
export function checkDisplayName(raw: string): NameCheck {
  const name = raw.normalize('NFC').trim().replace(/\s+/g, ' ');
  const len = Array.from(name).length;
  if (len < NAME_MIN) return { ok: false, reason: 'short' };
  if (len > NAME_MAX) return { ok: false, reason: 'long' };
  // The lobby caps UTF-8 bytes, not characters: an accented 16-character name can still be too long to host a room.
  if (nameBytes(name).length > LOBBY_NAME_MAX) return { ok: false, reason: 'long' };
  if (!NAME_CHARS.test(name) || BLANK_LETTER.test(name)) return { ok: false, reason: 'chars' };
  // A mark left after composing must not break up a listed word.
  const bare = name.replace(/\p{M}/gu, '');
  if (maskRude(bare) !== bare) return { ok: false, reason: 'rude' };
  return { ok: true, name };
}

/** Friendly anonymous default such as "SwiftEmber42"; `rng` returns an integer in [0, n). */
export function randomDisplayName(rng: (n: number) => number): string {
  return `${ADJ[rng(ADJ.length)] ?? ADJ[0]}${NOUN[rng(NOUN.length)] ?? NOUN[0]}${String(10 + rng(90))}`;
}

/** Stored name if valid, else null. Never throws. */
export function loadDisplayName(storage: NameStorage | undefined): string | null {
  try {
    const s = storage?.getItem(DISPLAY_NAME_KEY);
    if (!s) return null;
    const c = checkDisplayName(s);
    return c.ok ? c.name : null;
  } catch {
    return null;
  }
}

/** Validates then persists. Returns the check; ok:true also means saved (a failing storage returns ok:false, reason 'chars' is not used for it). */
export function saveDisplayName(storage: NameStorage | undefined, raw: string): NameCheck & { saved?: boolean } {
  const c = checkDisplayName(raw);
  if (!c.ok) return c;
  try {
    storage?.setItem(DISPLAY_NAME_KEY, c.name);
    return { ...c, saved: storage !== undefined };
  } catch {
    return { ...c, saved: false };
  }
}

/** The stored name, or a fresh anonymous one that is saved right away. */
export function ensureDisplayName(storage: NameStorage | undefined, rng: (n: number) => number): string {
  const have = loadDisplayName(storage);
  if (have) return have;
  const name = randomDisplayName(rng);
  saveDisplayName(storage, name);
  return name;
}
