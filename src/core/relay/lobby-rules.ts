/**
 * Online lobby rules (docs/ONLINE-PROTOCOL.md 4b), shared by the codec and the core. Integer-only: no Date, no TextDecoder.
 * The lobby is capability-gated: `RelayOptions.lobby` (default false) sets WELCOME `caps` bit 1; off, frames 0x24-0x27 are bad-frame.
 */

/** Bit 1 of the WELCOME caps byte. */
export const LOBBY_CAP_BIT = 2;
/** A room name is 1 to 16 UTF-8 bytes. */
export const LOBBY_NAME_MAX = 16;
/** Rows in one LOBBY_ROWS frame, newest first, no paging. */
export const LOBBY_MAX_ROWS = 20;
/** Bytes of one row before its name: code 6, element 1, pingHint 1, ageSec 2, nameLen 1. */
export const LOBBY_ROW_FIXED = 11;
/** Live public rooms at once (inside the global MAX_ROOMS); over it ROOM_OPEN is ERROR 0x0008. */
export const MAX_PUBLIC_ROOMS = 200;
/** A row whose host has not been heard from for this long is hidden from lists [choice]. */
export const LOBBY_FRESH_MS = 90_000;
/** A host frame rewrites the row's `seenMs` only when the stored value is older than this, which bounds the write rate [choice]. */
export const LOBBY_SEEN_REFRESH_MS = 30_000;
/** Tagged ERROR 1 detail of a rejected room name (empty or all-blank, bad UTF-8, controls); the link stays up. */
export const LOBBY_NAME_DETAIL = 0x2600;
/** Store key prefix of the lobby row family. */
export const LOBBY_PREFIX = 'lobby:';

/** The stored row of one public room (`lobby:<code>`). `name` is the base64 text of its UTF-8 bytes (the core has no UTF-8 codec). */
export interface LobbyRow {
  simVersion: number;
  flags: number;
  element: number;
  pingHint: number;
  name: string;
  openedMs: number;
  seenMs: number;
  /** When the room, and so the row, expires (the store's own TTL can lag; the core filters on it). */
  expMs: number;
}

/** What the host chose for a public room (the rest of the row is the relay's). */
export type PublicRoomInfo = Pick<LobbyRow, 'flags' | 'element' | 'pingHint' | 'name'>;
