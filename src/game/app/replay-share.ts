/** Copy-text sharing for replays: the same JSON as the .replay.json file, wrapped so it survives chat apps. */
import { CHARACTER_TEXT, type CharacterId } from '@core/menu-index';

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
 * The largest replay opened, so that a wrong or made-up one cannot hang the page. The longest the format allows (2 hours, a new
 * command on every tick) is about 7 MB; a real 10 minute 3v3 is well under 1 MB.
 */
export const MAX_REPLAY_BYTES = 32 * 1024 * 1024;
/** The same as share text (base64, a third longer), with room for the chat around it. */
const MAX_SHARE_CHARS = Math.ceil(MAX_REPLAY_BYTES / 3) * 4 + 1000;
export const REPLAY_TOO_BIG = 'This is far too big to be a replay, so it was not opened.';

/** The replay JSON in a base64 body, or undefined when the body is not all of it. */
function decodeBody(body: string): string | undefined {
  try {
    const bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
    const json = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    JSON.parse(json); // text that was cut short decodes but is no longer whole
    return json;
  } catch {
    return undefined;
  }
}

/** How many words of chat may follow a code. */
const MAX_WORDS_AFTER = 20;

/** Reads what follows the prefix: line breaks may split the code, and quotes, punctuation or words may follow it. */
function decodeAfterPrefix(rest: string): ShareDecode {
  const words = (/^[A-Za-z0-9+/=\s]*/.exec(rest)?.[0] ?? '').split(/\s+/).filter((w) => w !== '');
  for (let n = words.length; n > 0 && n >= words.length - MAX_WORDS_AFTER; n--) {
    const json = decodeBody(words.slice(0, n).join(''));
    if (json !== undefined) return { ok: true, json };
  }
  return { ok: false, message: 'Replay text is damaged.' };
}

/**
 * Turns pasted text back into replay JSON. Accepts the share text or a share link, with chat around either, or a raw
 * .replay.json body; the result still goes through parseReplayChecked and the playback hash verification.
 */
export function decodeShareText(text: string): ShareDecode {
  if (text.length > MAX_SHARE_CHARS) return { ok: false, message: REPLAY_TOO_BIG };
  const t = text.trim();
  if (t === '') return { ok: false, message: 'Paste replay text first.' };
  if (t.startsWith('{')) return { ok: true, json: t };
  // A link writes the code's `:+/=` as %XX; with that undone it reads like the code itself. A code has no % of its own.
  const source = t.replace(/%\s*([23])\s*([ABDF])/gi, (_m, a: string, b: string) => String.fromCharCode(parseInt(a + b, 16)));
  const start = source.indexOf(SHARE_PREFIX);
  if (start < 0) return { ok: false, message: 'Not replay text.' };
  return decodeAfterPrefix(source.slice(start + SHARE_PREFIX.length));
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

/** A file picked by mistake: JSON with no replay header at all. */
function wrongFile(candidate: unknown): string | undefined {
  const c = candidate as { header?: unknown; format?: unknown } | null | undefined;
  if (typeof c?.header === 'object' && c.header !== null) return undefined;
  return c?.format === 'tte-save' ? 'This is a save file, not a replay. Use Import save in Settings.' : 'This is not a replay file.';
}

/** Why a replay is refused, in the player's words. A replay from another game version says that, whatever tripped first. */
export function replayRefusal(message: string, candidate: unknown, current: number): string {
  const wrong = wrongFile(candidate);
  if (wrong !== undefined) return wrong;
  const v = (candidate as { header?: { simVersion?: unknown } } | null | undefined)?.header?.simVersion;
  if (typeof v === 'number' && Number.isInteger(v) && v !== current) {
    const why = `This replay is from a different version of the game, so it cannot be played (replay version ${String(v)}, game version ${String(current)}).`;
    // A newer replay means this tab is the one from before an update.
    return v > current ? `${why} Reload the page, then open it again.` : why;
  }
  if (message.includes('command bits')) return 'The replay contains inputs this game does not allow.';
  return PARSER_DETAIL.test(message) ? 'This replay is damaged, so it cannot be played.' : message;
}

/** The parser's own reasons name header fields and rule flags: a player is only told the file is damaged. */
const PARSER_DETAIL = /^(unknown sim flag|The replay )/;

/** The mark a list puts on a saved replay this build will not play as it was: '' for the same (or an unreadable) version. */
export function versionMark(simVersion: unknown, current: number): '' | 'older version' | 'newer version' {
  if (typeof simVersion !== 'number' || !Number.isInteger(simVersion) || simVersion === current) return '';
  return simVersion < current ? 'older version' : 'newer version';
}

/** The names players see for one side of a saved header; '' when it cannot be read (damaged storage). */
function sideNames(roster: unknown): string {
  if (!Array.isArray(roster)) return '';
  return (roster as readonly ({ character?: unknown } | null)[])
    .map((m) => (typeof m?.character === 'string' ? (CHARACTER_TEXT.get(m.character as CharacterId)?.name ?? m.character) : ''))
    .filter((name) => name !== '')
    .join(', ');
}

/** "Fiara, Pax vs Rokcore": who fought, from the header every saved replay already has; '' when a side cannot be read. */
export function matchup(header: unknown): string {
  const setup = (header as { setup?: { p1?: unknown; p2?: unknown } } | undefined)?.setup;
  const one = sideNames(setup?.p1);
  const two = sideNames(setup?.p2);
  return one && two ? `${one} vs ${two}` : '';
}

/** `replayRefusal` for replay text that has not been parsed yet. */
export function replayTextRefusal(message: string, json: string, current: number): string {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return message === 'The file is not valid JSON.' ? 'This is not a replay file, or it is damaged.' : message;
  }
  return replayRefusal(message, raw, current);
}
