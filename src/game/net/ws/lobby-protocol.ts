/**
 * Online lobby frames 0x24-0x27 (docs/ONLINE-PROTOCOL.md 4b), pure encode/decode. Byte layouts match the relay codec at tag
 * relay-v1.2.0. Integers are big-endian. Names are raw UTF-8 bytes; `nameBytes` / `nameText` convert. UTF-8 validity of a
 * ROOM_OPEN name is the relay's check (tagged ERROR 1, detail 0x2600), not structural.
 */
import { ROOM_CODE_RE } from '../relay';

import { ERR_RATE_LIMITED } from './relay-errors';
export const LOBBY_LIST_TYPE = 0x24;
export const LOBBY_ROWS_TYPE = 0x25;
export const ROOM_OPEN_TYPE = 0x26;
export const ROOM_LEAVE_TYPE = 0x27;
/** ROOM_JOIN (7 bytes: type, 6-char code), as in the base protocol. */
export const ROOM_JOIN_TYPE = 0x22;
/** A public room lives this long (docs/ONLINE-PROTOCOL.md, room life 10 min). */
export const ROOM_LIFE_SEC = 600;
/** WELCOME caps bit 1 (value 2): the relay offers the lobby. Bit 0 is chat. */
export const LOBBY_CAP_BIT = 2;
export const LOBBY_NAME_MAX = 16;
export const LOBBY_MAX_ROWS = 20;
/** Bytes of one row before its name: code 6, element 1, pingHint 1, ageSec 2, nameLen 1. */
const LOBBY_ROW_FIXED = 11;
/** ERROR 1 detail of a rejected room name (link stays up). */
export const LOBBY_NAME_DETAIL = 0x2600;
/** ERROR code answering a LOBBY_LIST sent more than once per 2 s (link stays up, `retryAfterSec` says when). */
export const LOBBY_RATE_LIMITED = ERR_RATE_LIMITED;
/** Clients should poll no faster than this (the relay's own limit is 1 per 2 s). */
export const LOBBY_POLL_MIN_MS = 5000;
/** Public rooms at once on a relay (informational; over it ROOM_OPEN is ERROR 8). */
export const MAX_PUBLIC_ROOMS = 200;

export interface LobbyRow {
  code: string;
  element: number;
  pingHint: number;
  ageSec: number;
  name: Uint8Array;
}
export interface RoomOpen {
  element: number;
  flags: number;
  pingHint: number;
  name: Uint8Array;
}

/** True when WELCOME `caps` offers the lobby. */
export function lobbySupported(caps: number): boolean { return (caps & LOBBY_CAP_BIT) !== 0; }

export const nameBytes = (s: string): Uint8Array => new TextEncoder().encode(s);
export const nameText = (b: Uint8Array): string => new TextDecoder().decode(b);

/** LOBBY_LIST (4 bytes): `filter` 0 = all (others reserved, answered as 0); `flags` must equal the host's. */
export function encodeLobbyList(flags: number, filter = 0): Uint8Array | undefined {
  if (!u(filter, 0xff) || !u(flags, 0xffff)) return undefined;
  const b = new Uint8Array(4);
  b[0] = LOBBY_LIST_TYPE;
  b[1] = filter;
  new DataView(b.buffer).setUint16(2, flags);
  return b;
}
export function decodeLobbyList(b: Uint8Array): { filter: number; flags: number } | undefined {
  if (b.length !== 4 || b[0] !== LOBBY_LIST_TYPE) return undefined;
  return { filter: b[1] as number, flags: new DataView(b.buffer, b.byteOffset).getUint16(2) };
}

/** ROOM_OPEN (6 + nameLen bytes, name 1 to 16 bytes). `undefined` for a field out of range. */
export function encodeRoomOpen(o: RoomOpen): Uint8Array | undefined {
  if (!u(o.element, 0xff) || !u(o.flags, 0xffff) || !u(o.pingHint, 0xff)) return undefined;
  if (o.name.length < 1 || o.name.length > LOBBY_NAME_MAX) return undefined;
  const b = new Uint8Array(6 + o.name.length);
  b[0] = ROOM_OPEN_TYPE;
  b[1] = o.element;
  new DataView(b.buffer).setUint16(2, o.flags);
  b[4] = o.pingHint;
  b[5] = o.name.length;
  b.set(o.name, 6);
  return b;
}
/** The relay closes (4001) on a wrong length, so a wrong length is `undefined` here too. */
export function decodeRoomOpen(b: Uint8Array): RoomOpen | undefined {
  if (b.length < 7 || b[0] !== ROOM_OPEN_TYPE) return undefined;
  const n = b[5] as number;
  if (n < 1 || n > LOBBY_NAME_MAX || b.length !== 6 + n) return undefined;
  return { element: b[1] as number, flags: new DataView(b.buffer, b.byteOffset).getUint16(2), pingHint: b[4] as number, name: b.slice(6) };
}

/** ROOM_LEAVE (1 byte, no reply; a host with no open room gets ERROR 6 no-room). */
export function encodeRoomLeave(): Uint8Array { return Uint8Array.of(ROOM_LEAVE_TYPE); }
export function isRoomLeave(b: Uint8Array): boolean { return b.length === 1 && b[0] === ROOM_LEAVE_TYPE; }

/** ROOM_JOIN (7 bytes). `undefined` for a code that is not 6 room-code characters. */
export function encodeRoomJoin(code: string): Uint8Array | undefined {
  const c = code.toUpperCase();
  return ROOM_CODE_RE.test(c) ? Uint8Array.of(ROOM_JOIN_TYPE, ...Array.from(c, (ch) => ch.charCodeAt(0))) : undefined;
}
export function decodeRoomJoin(b: Uint8Array): string | undefined {
  if (b.length !== 7 || b[0] !== ROOM_JOIN_TYPE) return undefined;
  const c = String.fromCharCode(...b.subarray(1));
  return ROOM_CODE_RE.test(c) ? c : undefined;
}

/** LOBBY_ROWS (2 to 542 bytes): `n` (0 to 20) rows, newest first. */
export function encodeLobbyRows(rows: readonly LobbyRow[]): Uint8Array | undefined {
  if (rows.length > LOBBY_MAX_ROWS) return undefined;
  let size = 2;
  for (const r of rows) {
    if (!ROOM_CODE_RE.test(r.code) || r.name.length > LOBBY_NAME_MAX || !u(r.element, 0xff) || !u(r.pingHint, 0xff) || !u(r.ageSec, 0xffff)) return undefined;
    size += LOBBY_ROW_FIXED + r.name.length;
  }
  const b = new Uint8Array(size);
  const d = new DataView(b.buffer);
  b[0] = LOBBY_ROWS_TYPE;
  b[1] = rows.length;
  let o = 2;
  for (const r of rows) {
    for (let i = 0; i < 6; i++) b[o + i] = r.code.charCodeAt(i);
    b[o + 6] = r.element;
    b[o + 7] = r.pingHint;
    d.setUint16(o + 8, r.ageSec);
    b[o + 10] = r.name.length;
    b.set(r.name, o + LOBBY_ROW_FIXED);
    o += LOBBY_ROW_FIXED + r.name.length;
  }
  return b;
}
/** `undefined` for a wrong total length, `n` over 20, a bad code or a name over 16 bytes. */
export function decodeLobbyRows(b: Uint8Array): LobbyRow[] | undefined {
  if (b.length < 2 || b[0] !== LOBBY_ROWS_TYPE) return undefined;
  const n = b[1] as number;
  if (n > LOBBY_MAX_ROWS) return undefined;
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const rows: LobbyRow[] = [];
  let o = 2;
  for (let i = 0; i < n; i++) {
    if (o + LOBBY_ROW_FIXED > b.length) return undefined;
    const code = String.fromCharCode(...b.subarray(o, o + 6));
    const len = b[o + 10] as number;
    if (!ROOM_CODE_RE.test(code) || len > LOBBY_NAME_MAX || o + LOBBY_ROW_FIXED + len > b.length) return undefined;
    rows.push({ code, element: b[o + 6] as number, pingHint: b[o + 7] as number, ageSec: d.getUint16(o + 8), name: b.slice(o + LOBBY_ROW_FIXED, o + LOBBY_ROW_FIXED + len) });
    o += LOBBY_ROW_FIXED + len;
  }
  return o === b.length ? rows : undefined;
}

function u(v: number, max: number): boolean { return Number.isInteger(v) && v >= 0 && v <= max; }
