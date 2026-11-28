/** Chat preferences: pure, storage injected, corrupt data never throws. */
export interface ChatPrefs {
  readonly chatOn: boolean;
  readonly emotesOnly: boolean;
  readonly muted: readonly string[];
}

export interface PrefsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const CHAT_PREFS_KEY = 'tte.chatPrefs';
export const MUTE_LIST_CAP = 50;
const MUTE_ID_MAX = 64;

export const DEFAULT_CHAT_PREFS: ChatPrefs = Object.freeze({
  chatOn: true,
  emotesOnly: false,
  muted: Object.freeze([]),
});

/** Coerce any value into valid prefs; unknown or bad fields fall back to defaults. */
export function normalizePrefs(raw: unknown): ChatPrefs {
  if (typeof raw !== 'object' || raw === null) return DEFAULT_CHAT_PREFS;
  const r = raw as Record<string, unknown>;
  const muted: string[] = [];
  if (Array.isArray(r['muted'])) {
    for (const m of r['muted']) {
      if (muted.length >= MUTE_LIST_CAP) break;
      if (typeof m === 'string' && m.length > 0 && m.length <= MUTE_ID_MAX && !muted.includes(m)) muted.push(m);
    }
  }
  return {
    chatOn: typeof r['chatOn'] === 'boolean' ? r['chatOn'] : true,
    emotesOnly: typeof r['emotesOnly'] === 'boolean' ? r['emotesOnly'] : false,
    muted,
  };
}

export function loadChatPrefs(storage: PrefsStorage | undefined): ChatPrefs {
  try {
    const s = storage?.getItem(CHAT_PREFS_KEY);
    return s ? normalizePrefs(JSON.parse(s)) : DEFAULT_CHAT_PREFS;
  } catch {
    return DEFAULT_CHAT_PREFS;
  }
}

/** Returns false when storage is missing or throws (quota, private mode). */
export function saveChatPrefs(storage: PrefsStorage | undefined, prefs: ChatPrefs): boolean {
  try {
    if (!storage) return false;
    storage.setItem(CHAT_PREFS_KEY, JSON.stringify(normalizePrefs(prefs)));
    return true;
  } catch {
    return false;
  }
}

export function setChatOn(p: ChatPrefs, chatOn: boolean): ChatPrefs {
  return { ...p, chatOn };
}

export function setEmotesOnly(p: ChatPrefs, emotesOnly: boolean): ChatPrefs {
  return { ...p, emotesOnly };
}

/** Adds an id; at the cap the oldest entry is dropped. */
export function mutePeer(p: ChatPrefs, id: string): ChatPrefs {
  if (id.length === 0 || id.length > MUTE_ID_MAX || p.muted.includes(id)) return p;
  return { ...p, muted: [...p.muted, id].slice(-MUTE_LIST_CAP) };
}

export function unmutePeer(p: ChatPrefs, id: string): ChatPrefs {
  return p.muted.includes(id) ? { ...p, muted: p.muted.filter((m) => m !== id) } : p;
}

export function isMuted(p: ChatPrefs, id: string): boolean {
  return p.muted.includes(id);
}
