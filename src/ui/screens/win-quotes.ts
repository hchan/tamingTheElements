/**
 * Win quotes (view only): each hero has a few short, grim lines for the victory
 * screen, and the loser gets a reaction line. Chosen by presentation code from a
 * stable hash of the hero name and a caller-supplied number (XP, seed...), so the
 * same match always shows the same quote. No sim state, no Math.random.
 */

import { DEFAULT_LOCALE, ENGLISH_QUOTES, quoteText } from './win-quotes-locale';

/** Ids of a pool (`prefix.0`, `prefix.1`...), counted from the English table. */
function poolIds(prefix: string): readonly string[] {
  const ids: string[] = [];
  while (`${prefix}.${String(ids.length)}` in ENGLISH_QUOTES) ids.push(`${prefix}.${String(ids.length)}`);
  return ids;
}

function englishPools(prefix: string, keys: readonly string[]): Readonly<Record<string, readonly string[]>> {
  const out: Record<string, readonly string[]> = {};
  for (const k of keys) out[k] = poolIds(`${prefix}.${k}`).map((id) => quoteText(id));
  return out;
}

function keysOf(prefix: string): string[] {
  const seen = new Set<string>();
  for (const id of Object.keys(ENGLISH_QUOTES)) if (id.startsWith(prefix)) seen.add(id.slice(prefix.length, id.lastIndexOf('.')));
  return [...seen];
}

/** English views of the locale table (used by tests and as the canonical pool shape). */
export const WIN_QUOTES: Readonly<Record<string, readonly string[]>> = englishPools('win', keysOf('win.'));

export const LOSS_QUOTES: readonly string[] = poolIds('loss').map((id) => quoteText(id));

const GENERIC: readonly string[] = ['The elements are not kind. They are fair.'];

/** FNV-1a over the key, folded with a number; integer maths only. */
export function quoteIndex(key: string, salt: number, count: number): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (salt | 0), 0x01000193);
  return (h >>> 0) % count;
}

/** Rival lines, keyed `winner>loser`. Used only when the opponent is known; else the hero pool. */
export const OPPONENT_QUOTES: Readonly<Record<string, readonly string[]>> = englishPools('rival', keysOf('rival.'));

export function winQuote(hero: string | null, salt: number, opponent?: string | null, locale: string = DEFAULT_LOCALE): string {
  const rivalKey = hero !== null && opponent ? `${hero}>${opponent}` : '';
  const rival = rivalKey ? poolIds(`rival.${rivalKey}`) : [];
  const heroPool = hero !== null ? poolIds(`win.${hero}`) : [];
  const ids = rival.length > 0 ? rival : heroPool;
  if (ids.length === 0) return GENERIC[0] ?? '';
  const id = ids[quoteIndex(rival.length > 0 ? rivalKey : (hero ?? ''), salt, ids.length)];
  return (id !== undefined ? quoteText(id, locale) : '') || (GENERIC[0] ?? '');
}

export function lossQuote(salt: number, locale: string = DEFAULT_LOCALE): string {
  const ids = poolIds('loss');
  const id = ids[quoteIndex('loss', salt, ids.length)];
  return id !== undefined ? quoteText(id, locale) : '';
}
