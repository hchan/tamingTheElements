/**
 * Private room code inside the lobby (docs/ONLINE-PROTOCOL.md 4, 4b): the same lobby state, the ROOM_CREATE / ROOM_JOIN
 * path. A private room is never in LOBBY_ROWS; the host reads its code from ROOM_CREATED (`hosted.code`) and shares it, a
 * friend types it. Pure: wraps `lobbyStep`, so there is one client path and one state. No sockets, no clock of its own.
 */
import { cleanRoomCode } from '../relay';
import { lobbyStep, type LobbyConfig, type LobbyState, type LobbyStep } from './lobby-state';

export const ROOM_CREATE_TYPE = 0x20;

export type PrivateEvent =
  | { readonly t: 'create'; readonly nowMs: number }
  | { readonly t: 'join'; readonly nowMs: number; readonly text: string };

export interface PrivateStep extends LobbyStep {
  /** The typed text cannot be a room code (nothing was sent). */
  readonly badCode: boolean;
}

/** Create a private room (one byte, answered by ROOM_CREATED) or join by typed code (spaces and case forgiven). */
export function privateStep(s: LobbyState, e: PrivateEvent, cfg: LobbyConfig): PrivateStep {
  if (e.t === 'create') {
    if (s.mismatch || !s.connected || !s.supported || s.hosted || s.opening || s.joining) return { state: s, send: [], badCode: false };
    return { state: { ...s, opening: true, openingPrivate: true, expired: false, issue: undefined }, send: [Uint8Array.of(ROOM_CREATE_TYPE)], badCode: false };
  }
  const code = cleanRoomCode(e.text);
  if (!code) return { state: s, send: [], badCode: true };
  return { ...lobbyStep(s, { t: 'join', nowMs: e.nowMs, code }, cfg), badCode: false };
}

/** Code as shown to share: "ABC DEF". */
export const formatRoomCode = (code: string): string => `${code.slice(0, 3)} ${code.slice(3)}`;
