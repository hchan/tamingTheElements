/**
 * DRAFT lobby wire numbers (backend proposal 2026-11-28; the server spec wins when it lands).
 * Every frame id and limit of the lobby codec lives here so a counter-proposal is a one-file edit.
 * `PROTOCOL_VERSION` stays 3; 0x20-0x23 (ROOM_CREATE/CREATED/JOIN/PEER) are unchanged.
 */
export const LobbyFrame = {
  ROOM_JOIN: 0x22,
  LOBBY_LIST: 0x24,
  LOBBY_ROWS: 0x25,
  ROOM_OPEN: 0x26,
  ROOM_LEAVE: 0x27,
} as const;

/** ERROR codes added or reused by the lobby. */
export const LobbyError = {
  BUSY: 0x0005,
  NO_ROOM: 0x0006,
  RATE_LIMITED: 0x0009,
  SIM_MISMATCH: 0x000a,
  ROOM_FULL: 0x000f,
} as const;

export const LOBBY_MAX_ROWS = 20;
export const LOBBY_NAME_MIN_BYTES = 1;
export const LOBBY_NAME_MAX_BYTES = 16;
export const LOBBY_FILTER_ALL = 0;
/** `pingHint` values: 0 unknown, 1 under 50 ms, 2 under 100, 3 under 200, 4 slower. */
export const LOBBY_PING_HINT_MAX = 4;
/** Server limit: one LOBBY_LIST per 2 s. The client polls no faster than every 5 s. */
export const LOBBY_LIST_MIN_INTERVAL_MS = 2000;
export const LOBBY_POLL_INTERVAL_MS = 5000;
/** Server hides rows not seen for 90 s; a room lives 10 min. */
export const LOBBY_ROW_STALE_SEC = 90;
export const LOBBY_ROOM_TTL_SEC = 600;
/** Pre-match chat is the 0x70 CHAT frame with this matchId (room before the match). */
export const LOBBY_CHAT_MATCH_ID = 0;
