/**
 * Pure client lobby state (docs/ONLINE-PROTOCOL.md 4b): open games, my hosted game, joining, expired, handshake mismatch.
 * A reducer: `lobbyStep(state, event, cfg)` returns the next state and the frames to send. Time arrives as `nowMs` on each
 * event (the caller's injected clock); no `Date`, no DOM, no sockets. LOBBY_LIST is polled no faster than LOBBY_POLL_MIN_MS
 * and an ERROR 9 pushes the next poll out by its `retryAfterSec`.
 */
import { decodeLobby } from './lobby-codec';
import {
  LOBBY_NAME_DETAIL, LOBBY_POLL_MIN_MS, LOBBY_RATE_LIMITED, ROOM_JOIN_TYPE, ROOM_LIFE_SEC, decodeLobbyRows, encodeLobbyList, encodeRoomJoin, encodeRoomLeave, encodeRoomOpen, lobbySupported, nameBytes,
  type LobbyRow,
} from './lobby-protocol';
import { ERR_BUSY, ERR_FULL, ERR_NO_ROOM, ERR_SIM_MISMATCH, ERR_VERSION_MISMATCH } from './relay-errors';
import { decodeFrame } from './wire';

export { ROOM_JOIN_TYPE };

export interface LobbyConfig {
  /** Versions this client speaks; a different WELCOME version or MATCH simVersion is a mismatch. */
  readonly protocol: number;
  readonly sim: number;
  /** Must equal the host's flags (LOBBY_LIST only shows rooms with the same flags). */
  readonly flags: number;
}

export type LobbyMismatch = 'protocol' | 'sim';
export type LobbyIssue = 'name-rejected' | 'no-room' | 'room-full' | 'rate-limited' | 'full' | 'already-open';

export interface HostRequest { readonly name: string; readonly element: number; readonly pingHint: number }
/** `private`: opened by ROOM_CREATE (code shared by hand, never listed); a ROOM_OPEN game is public. */
export interface HostedGame { readonly code: string; readonly expiresMs: number; readonly peerJoined: boolean; readonly private: boolean }
export interface LobbyMatch { readonly matchId: number; readonly slot: number; readonly seed: number }

export interface LobbyState {
  /** WELCOME seen. */
  readonly connected: boolean;
  /** WELCOME caps offered the lobby. */
  readonly supported: boolean;
  readonly mismatch: LobbyMismatch | undefined;
  /** Rows of the last LOBBY_ROWS, newest first, including my own room. */
  readonly rows: readonly LobbyRow[];
  /** `nowMs` when `rows` arrived; a row's age now is `ageSec` plus the time since. */
  readonly rowsAtMs: number;
  /** My last ROOM_OPEN request, kept so `rehost` can reopen after expiry. */
  readonly lastHost: HostRequest | undefined;
  readonly hosted: HostedGame | undefined;
  /** ROOM_OPEN sent, ROOM_CREATED not yet seen. */
  readonly opening: boolean;
  /** The pending open is a private ROOM_CREATE (set by privateStep); ROOM_CREATED then yields a private hosted game. */
  readonly openingPrivate: boolean;
  /** Opens I left (ROOM_LEAVE) before their answer came; each late ROOM_CREATED, error 8 or name ERROR 1 is swallowed against this. */
  readonly staleCreates: number;
  /** Code of my last game that was cancelled or went with its connection: a list reply can still hold its row. */
  readonly closedCode: string | undefined;
  /** Code of a ROOM_JOIN awaiting its answer. */
  readonly joining: string | undefined;
  /** `nowMs` the pending join went out; see LOBBY_JOIN_TIMEOUT_MS. */
  readonly joiningAtMs: number;
  /** My room's TTL ran out or the relay no longer knows it. */
  readonly expired: boolean;
  readonly match: LobbyMatch | undefined;
  readonly issue: LobbyIssue | undefined;
  /** Earliest `nowMs` at which the next LOBBY_LIST may go out. */
  readonly nextPollMs: number;
}

export type LobbyEvent =
  | { readonly t: 'frame'; readonly nowMs: number; readonly bytes: Uint8Array }
  | { readonly t: 'tick'; readonly nowMs: number }
  | { readonly t: 'host'; readonly nowMs: number; readonly name: string; readonly element: number; readonly pingHint: number }
  | { readonly t: 'rehost'; readonly nowMs: number }
  /** My display name changed: a listed game carries the old one until it is opened again. */
  | { readonly t: 'rename'; readonly nowMs: number; readonly name: string }
  | { readonly t: 'leave'; readonly nowMs: number }
  /** The socket dropped and is being dialled again: nothing listed can be joined until `relinked`. */
  | { readonly t: 'unlinked'; readonly nowMs: number }
  /** The socket was replaced with nothing resumed: the relay dropped my game and any pending join with the old one. */
  | { readonly t: 'relinked'; readonly nowMs: number }
  | { readonly t: 'join'; readonly nowMs: number; readonly code: string };

export interface LobbyStep { readonly state: LobbyState; readonly send: readonly Uint8Array[] }

export function initialLobbyState(): LobbyState {
  return { connected: false, supported: false, mismatch: undefined, rows: [], rowsAtMs: 0, lastHost: undefined, hosted: undefined, opening: false, openingPrivate: false, staleCreates: 0, closedCode: undefined, joining: undefined, joiningAtMs: 0, expired: false, match: undefined, issue: undefined, nextPollMs: 0 };
}

/** How long a ROOM_JOIN may stay unanswered before the client gives up on it. */
const LOBBY_JOIN_TIMEOUT_MS = 15_000;

/** Rows to show: everyone's open games except my own. */
export function openGames(s: LobbyState, nowMs?: number): readonly LobbyRow[] {
  const fresh = nowMs === undefined ? s.rows : s.rows.filter((r) => !staleRow(s, r, nowMs));
  return fresh.filter((r) => r.code !== s.hosted?.code && r.code !== s.closedCode);
}

/** A listed game counts as old this share of its life in, so the panel can fade it before the relay drops it. */
export const LOBBY_AGING_SEC = ROOM_LIFE_SEC * 0.75;

/** True once a row (as listed plus time since the list) is past LOBBY_AGING_SEC; stale rows are dropped separately. */
export function isAgingRow(s: LobbyState, r: LobbyRow, nowMs: number): boolean {
  return r.ageSec + Math.max(0, nowMs - s.rowsAtMs) / 1000 >= LOBBY_AGING_SEC;
}

/** A row whose age (as listed plus time since the list) reached the room life: the relay has dropped it. */
function staleRow(s: LobbyState, r: LobbyRow, nowMs: number): boolean {
  return r.ageSec + Math.max(0, nowMs - s.rowsAtMs) / 1000 >= ROOM_LIFE_SEC;
}

export function lobbyStep(s: LobbyState, e: LobbyEvent, cfg: LobbyConfig): LobbyStep {
  if (s.mismatch) return { state: s, send: [] };
  switch (e.t) {
    case 'frame': return onFrame(s, e.bytes, e.nowMs, cfg);
    case 'tick': return onTick(s, e.nowMs, cfg);
    case 'host': return host(s, { name: e.name, element: e.element, pingHint: e.pingHint }, cfg);
    case 'rehost': return s.lastHost && s.expired ? host(s, s.lastHost, cfg) : { state: s, send: [] };
    case 'rename': return renamed(s, e.name, e.nowMs, cfg);
    case 'leave': {
      if (!s.hosted && !s.opening) return { state: s, send: [] };
      const stale = s.opening && !s.hosted ? s.staleCreates + 1 : s.staleCreates;
      return { state: { ...closed(s, s.hosted?.code), hosted: undefined, opening: false, openingPrivate: false, staleCreates: stale, expired: false }, send: [encodeRoomLeave()] };
    }
    case 'unlinked': return { state: { ...s, connected: false, joining: undefined }, send: [] };
    case 'relinked': return relinked(s, cfg);
    default: {
      const code = e.code.toUpperCase();
      const f = encodeRoomJoin(code);
      if (!live(s) || s.joining || s.hosted || s.opening || s.match || !f) return { state: s, send: [] };
      return { state: { ...s, joining: code, joiningAtMs: e.nowMs, issue: undefined, expired: false }, send: [f] };
    }
  }
}

/** My game `code` is gone: its row leaves the list now, and `closedCode` hides it from a list reply still on the way. */
function closed(s: LobbyState, code: string | undefined): LobbyState {
  return code === undefined ? s : { ...s, closedCode: code, rows: s.rows.filter((r) => r.code !== code) };
}

function host(s: LobbyState, h: HostRequest, cfg: LobbyConfig): LobbyStep {
  if (!live(s) || s.hosted || s.opening || s.joining) return { state: s, send: [] };
  const f = encodeRoomOpen({ element: h.element, flags: cfg.flags, pingHint: h.pingHint, name: nameBytes(h.name) });
  return f ? { state: { ...s, opening: true, openingPrivate: false, expired: false, issue: undefined, lastHost: h }, send: [f] } : { state: { ...s, issue: 'name-rejected' }, send: [] };
}

/** A listed game nobody is joining is left and opened again; while the link is down, `relinked` picks the new name up. */
function renamed(s: LobbyState, name: string, nowMs: number, cfg: LobbyConfig): LobbyStep {
  if (!s.lastHost || s.match || s.lastHost.name === name) return { state: s, send: [] };
  const h: HostRequest = { ...s.lastHost, name };
  const st: LobbyState = { ...s, lastHost: h };
  const listed = (s.opening && !s.openingPrivate) || (s.hosted?.private === false && !s.hosted.peerJoined);
  if (!listed || !live(s)) return { state: st, send: [] };
  const left = lobbyStep(st, { t: 'leave', nowMs }, cfg);
  const opened = host(left.state, h, cfg);
  return { state: opened.state, send: [...left.send, ...opened.send] };
}

/** A listed game is opened again on the new socket; a private one cannot keep its code, so it reads as expired. */
function relinked(s: LobbyState, cfg: LobbyConfig): LobbyStep {
  const listed = (s.opening && !s.openingPrivate) || s.hosted?.private === false;
  const hadPrivate = s.hosted?.private === true || (s.opening && s.openingPrivate);
  const st: LobbyState = { ...closed(s, s.hosted?.code), connected: true, hosted: undefined, opening: false, openingPrivate: false, staleCreates: 0, joining: undefined, expired: s.expired || hadPrivate };
  return listed && s.lastHost ? host(st, s.lastHost, cfg) : { state: st, send: [] };
}

const live = (s: LobbyState): boolean => s.connected && s.supported;

function onTick(s: LobbyState, nowMs: number, cfg: LobbyConfig): LobbyStep {
  let st = s;
  if (st.hosted && nowMs >= st.hosted.expiresMs) st = { ...st, hosted: undefined, expired: true };
  // A join the relay never answered (the frame went to a dead socket) must not block every later join and host.
  if (st.joining && nowMs - st.joiningAtMs >= LOBBY_JOIN_TIMEOUT_MS) st = { ...st, joining: undefined, issue: 'no-room' };
  if (st.rows.some((r) => staleRow(st, r, nowMs))) st = { ...st, rows: st.rows.filter((r) => !staleRow(st, r, nowMs)) };
  if (!live(st) || st.match || nowMs < st.nextPollMs) return { state: st, send: [] };
  const f = encodeLobbyList(cfg.flags);
  return f ? { state: { ...st, nextPollMs: nowMs + LOBBY_POLL_MIN_MS }, send: [f] } : { state: st, send: [] };
}

function onFrame(s: LobbyState, b: Uint8Array, nowMs: number, cfg: LobbyConfig): LobbyStep {
  const none = (state: LobbyState): LobbyStep => ({ state, send: [] });
  const rows = decodeLobbyRows(b);
  // A fresh list proves the poll got through, so a rate-limit note is stale; other issues stay until the player acts.
  if (rows) return none({ ...s, rows, rowsAtMs: nowMs, issue: s.issue === 'rate-limited' ? undefined : s.issue });
  const err = decodeFrame(b);
  if (err?.t === 'error') return none(onError(s, err.code, err.retryAfterSec, err.detail, nowMs));
  const l = decodeLobby(b);
  if (!l) return none(s);
  switch (l.t) {
    case 'welcome':
      if (l.ver !== cfg.protocol) return none({ ...s, mismatch: 'protocol' });
      return none({ ...s, connected: true, supported: lobbySupported(l.caps) });
    case 'room-created':
      if (s.staleCreates > 0) return none({ ...closed(s, l.code), staleCreates: s.staleCreates - 1 });
      if (!s.opening) return none(s); // Unasked (a repeat): it must not reopen a cancelled game or reset the one up.
      return none({ ...s, opening: false, openingPrivate: false, expired: false, hosted: { code: l.code, expiresMs: nowMs + l.ttlSec * 1000, peerJoined: false, private: s.openingPrivate } });
    case 'room-peer': return none(s.hosted ? { ...s, hosted: { ...s.hosted, peerJoined: l.joined } } : s);
    case 'match':
      if (l.simVersion !== cfg.sim) return none({ ...s, mismatch: 'sim' });
      return none({ ...s, match: { matchId: l.matchId, slot: l.slot, seed: l.seed }, joining: undefined, opening: false });
    default: return none(s);
  }
}

function onError(s: LobbyState, code: number, retryAfterSec: number, detail: number, nowMs: number): LobbyState {
  switch (code) {
    case ERR_VERSION_MISMATCH: return { ...s, mismatch: 'protocol' };
    case ERR_SIM_MISMATCH: return { ...s, mismatch: 'sim' };
    case LOBBY_RATE_LIMITED: return { ...s, issue: 'rate-limited', nextPollMs: nowMs + Math.max(retryAfterSec * 1000, LOBBY_POLL_MIN_MS) };
    case ERR_NO_ROOM:
      // Unknown or expired code: a failed join drops that row; with no join pending it was my own room that went.
      if (s.joining) return { ...s, joining: undefined, issue: 'no-room', rows: s.rows.filter((r) => r.code !== s.joining) };
      return s.hosted ? { ...s, hosted: undefined, expired: true } : s;
    case ERR_FULL:
      // The room filled between the list and my join: drop the row, the player may pick another.
      return s.joining ? { ...s, joining: undefined, issue: 'room-full', rows: s.rows.filter((r) => r.code !== s.joining) } : s;
    case 8: return s.staleCreates > 0 ? { ...s, staleCreates: s.staleCreates - 1 } : { ...s, opening: false, issue: 'full' };
    case ERR_BUSY:
      if (s.joining) return { ...s, joining: undefined, issue: 'already-open' };
      // No join pending: the relay refused my ROOM_OPEN / ROOM_CREATE (or one I already cancelled); free the Host buttons.
      return s.staleCreates > 0 ? { ...s, staleCreates: s.staleCreates - 1 } : { ...s, opening: false, openingPrivate: false, issue: 'already-open' };
    case 1:
      if (detail !== LOBBY_NAME_DETAIL) return s;
      return s.staleCreates > 0 ? { ...s, staleCreates: s.staleCreates - 1 } : { ...s, opening: false, issue: 'name-rejected' };
    default: return s;
  }
}
