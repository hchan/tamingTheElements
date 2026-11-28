/**
 * Anonymous display name: validate, normalise and persist. Pure apart from the injected storage (localStorage in the app).
 * Rejects what the chat word filter would mask; no UI here.
 */
import { maskRude } from './chat-filter';

export const NAME_MIN = 2;
export const NAME_MAX = 16;
export const NAME_STORAGE_KEY = 'tte.displayName';

/** Minimal storage surface (a subset of `Storage`). */
export interface NameStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export type NameProblem = 'empty' | 'tooShort' | 'tooLong' | 'badChars' | 'rude';
export type NameResult =
  | { readonly ok: true; readonly name: string }
  | { readonly ok: false; readonly problem: NameProblem };

/** Letters, digits, and single inner spaces, underscores, hyphens, dots. */
const ALLOWED = /^[\p{L}\p{N}]+(?:[ _.-][\p{L}\p{N}]+)*$/u;

/** NFC, trim, collapse whitespace runs to one space. */
export function normaliseName(raw: string): string {
  return raw.normalize('NFC').replace(/\s+/gu, ' ').trim();
}

export function validateName(raw: string): NameResult {
  const name = normaliseName(raw);
  const len = Array.from(name).length;
  if (len === 0) return { ok: false, problem: 'empty' };
  if (len < NAME_MIN) return { ok: false, problem: 'tooShort' };
  if (len > NAME_MAX) return { ok: false, problem: 'tooLong' };
  if (!ALLOWED.test(name)) return { ok: false, problem: 'badChars' };
  if (maskRude(name) !== name) return { ok: false, problem: 'rude' };
  return { ok: true, name };
}

/** Saved name, or null when none/invalid (a stale or tampered value is ignored). */
export function loadName(storage: NameStorage): string | null {
  let raw: string | null;
  try {
    raw = storage.getItem(NAME_STORAGE_KEY);
  } catch {
    return null;
  }
  if (raw === null) return null;
  const r = validateName(raw);
  return r.ok ? r.name : null;
}

/** Validates then persists; a storage failure still returns the valid name (session-only). */
export function saveName(storage: NameStorage, raw: string): NameResult {
  const r = validateName(raw);
  if (r.ok) {
    try {
      storage.setItem(NAME_STORAGE_KEY, r.name);
    } catch {
      /* private mode / quota: keep the name for this session */
    }
  }
  return r;
}
