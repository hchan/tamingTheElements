/** Copy-text sharing for replays: the same JSON as the .replay.json file, wrapped so it survives chat apps. */
export const SHARE_PREFIX = 'TTE-REPLAY1:';

/** Wraps serialized replay JSON as one line of copyable text. */
export function encodeShareText(json: string): string {
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return SHARE_PREFIX + btoa(bin);
}

type ShareDecode = { readonly ok: true; readonly json: string } | { readonly ok: false; readonly message: string };

/**
 * Turns pasted text back into replay JSON. Accepts the share text or a raw .replay.json body; the result still goes
 * through parseReplayChecked and the playback hash verification, so a damaged paste is rejected there.
 */
export function decodeShareText(text: string): ShareDecode {
  const t = text.trim();
  if (t === '') return { ok: false, message: 'Paste replay text first.' };
  if (t.startsWith('{')) return { ok: true, json: t };
  const at = t.indexOf('#replay?');
  // A real link has no raw whitespace (encodeURIComponent), so cut at the first space or newline of chat around it.
  if (at >= 0) return readShareLink(t.slice(at).split(/\s/)[0] ?? '') ?? { ok: false, message: 'Not replay text.' };
  if (!t.startsWith(SHARE_PREFIX)) return { ok: false, message: 'Not replay text.' };
  try {
    const bin = atob(t.slice(SHARE_PREFIX.length).replace(/\s+/g, ''));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const json = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    JSON.parse(json); // text that was cut short decodes but is no longer whole
    return { ok: true, json };
  } catch {
    return { ok: false, message: 'Replay text is damaged.' };
  }
}

/** Longest share link offered; browsers and chat apps truncate far beyond this, so larger replays use copy text. */
export const MAX_LINK_LENGTH = 8000;
const LINK_PARAM = 't';

/** Builds `<base>#replay?t=<share text>`, or undefined when it would exceed MAX_LINK_LENGTH. */
export function encodeShareLink(base: string, json: string): string | undefined {
  const link = `${base.split('#')[0] ?? ''}#replay?${LINK_PARAM}=${encodeURIComponent(encodeShareText(json))}`;
  return link.length > MAX_LINK_LENGTH ? undefined : link;
}

/** Reads a `#replay?t=...` fragment. Undefined when the fragment carries no share parameter. */
export function readShareLink(hash: string): ShareDecode | undefined {
  const m = /^#?replay\?(.*)$/.exec(hash);
  if (!m) return undefined;
  const value = new URLSearchParams(m[1]).get(LINK_PARAM);
  if (value === null) return undefined;
  // URLSearchParams reads a literal + as a space; base64 has no spaces, so restore it.
  return decodeShareText(value.replace(/ /g, '+'));
}

/** Why a replay is refused, in the player's words. A replay from another game version says that, whatever tripped first. */
export function replayRefusal(message: string, candidate: unknown, current: number): string {
  const v = (candidate as { header?: { simVersion?: unknown } } | null | undefined)?.header?.simVersion;
  if (typeof v === 'number' && Number.isInteger(v) && v !== current) {
    const why = `This replay is from a different version of the game, so it cannot be played (replay version ${String(v)}, game version ${String(current)}).`;
    // A newer replay means this tab is the one from before an update.
    return v > current ? `${why} Reload the page, then open it again.` : why;
  }
  return message.includes('command bits') ? 'The replay contains inputs this game does not allow.' : message;
}

/** The mark a list puts on a saved replay this build will not play as it was: '' for the same (or an unreadable) version. */
export function versionMark(simVersion: unknown, current: number): '' | 'older version' | 'newer version' {
  if (typeof simVersion !== 'number' || !Number.isInteger(simVersion) || simVersion === current) return '';
  return simVersion < current ? 'older version' : 'newer version';
}

/** `replayRefusal` for replay text that has not been parsed yet. */
export function replayTextRefusal(message: string, json: string, current: number): string {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return message;
  }
  return replayRefusal(message, raw, current);
}
