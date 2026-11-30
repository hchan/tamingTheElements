// Anonymous display name: chosen once, kept in localStorage, screened with the chat wordlist. Storage and rng are injected.
import { maskRude } from '../net/ws/chat-filter';

export interface NameStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const DISPLAY_NAME_KEY = 'tte.displayName';
export const NAME_MIN = 2;
export const NAME_MAX = 16;

const ADJ = ['Brave', 'Swift', 'Quiet', 'Bright', 'Wild', 'Calm', 'Bold', 'Lucky'] as const;
const NOUN = ['Ember', 'Tide', 'Gust', 'Stone', 'Spark', 'Wave', 'Breeze', 'Boulder'] as const;

export type NameCheck = { ok: true; name: string } | { ok: false; reason: 'short' | 'long' | 'chars' | 'rude' };

/** Trim, collapse spaces, then check length, characters (letters, digits, space, _ -) and the rude-word list. */
export function checkDisplayName(raw: string): NameCheck {
  const name = raw.trim().replace(/\s+/g, ' ');
  const len = Array.from(name).length;
  if (len < NAME_MIN) return { ok: false, reason: 'short' };
  if (len > NAME_MAX) return { ok: false, reason: 'long' };
  if (!/^[\p{L}\p{N} _-]+$/u.test(name)) return { ok: false, reason: 'chars' };
  if (maskRude(name) !== name) return { ok: false, reason: 'rude' };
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
