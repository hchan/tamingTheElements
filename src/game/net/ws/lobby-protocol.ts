import { ROOM_CODE_RE } from '../relay';
import {
  LOBBY_MAX_ROWS,
  LOBBY_NAME_MAX_BYTES,
  LOBBY_NAME_MIN_BYTES,
  LOBBY_PING_HINT_MAX,
  LobbyFrame,
} from './lobby-constants';

/** Pure lobby frames (DRAFT, docs/ONLINE-PROTOCOL.md section 11). Big-endian, like wire.ts. */
export interface LobbyRow {
  code: string;
  element: number;
  pingHint: number;
  ageSec: number;
  name: string;
}
export interface RoomOpen {
  element: number;
  flags: number;
  name: string;
}

// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/;
const CONTROL_ALL = new RegExp(CONTROL.source, 'g');
const enc = new TextEncoder();
const dec = new TextDecoder('utf-8', { fatal: true });

/** Strips control characters and returns the UTF-8 bytes, or `undefined` when empty or over 16 bytes. */
export function encodeDisplayName(name: string): Uint8Array | undefined {
  const bytes = enc.encode(name.replace(CONTROL_ALL, ''));
  return bytes.length < LOBBY_NAME_MIN_BYTES || bytes.length > LOBBY_NAME_MAX_BYTES ? undefined : bytes;
}

function decodeName(b: Uint8Array): string | undefined {
  if (b.length < LOBBY_NAME_MIN_BYTES || b.length > LOBBY_NAME_MAX_BYTES) return undefined;
  try {
    const s = dec.decode(b);
    return s.length > 0 && !CONTROL.test(s) ? s : undefined;
  } catch {
    return undefined;
  }
}

const u8ok = (n: number): boolean => Number.isInteger(n) && n >= 0 && n <= 0xff;
const u16ok = (n: number): boolean => Number.isInteger(n) && n >= 0 && n <= 0xffff;

/** C to S 0x24: filter 0 = all. */
export function encodeLobbyList(filter = 0): Uint8Array | undefined {
  return u8ok(filter) ? Uint8Array.of(LobbyFrame.LOBBY_LIST, filter) : undefined;
}
export function decodeLobbyList(b: Uint8Array): { filter: number } | undefined {
  return b.length === 2 && b[0] === LobbyFrame.LOBBY_LIST ? { filter: b[1] ?? 0 } : undefined;
}

/** C to S 0x26: opens a public room. `undefined` for a bad name or field. */
export function encodeRoomOpen(o: RoomOpen): Uint8Array | undefined {
  const name = encodeDisplayName(o.name);
  if (name === undefined || !u8ok(o.element) || !u16ok(o.flags)) return undefined;
  const out = new Uint8Array(5 + name.length);
  const d = new DataView(out.buffer);
  d.setUint8(0, LobbyFrame.ROOM_OPEN);
  d.setUint8(1, o.element);
  d.setUint16(2, o.flags);
  d.setUint8(4, name.length);
  out.set(name, 5);
  return out;
}
export function decodeRoomOpen(b: Uint8Array): RoomOpen | undefined {
  if (b.length < 5 || b[0] !== LobbyFrame.ROOM_OPEN) return undefined;
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const n = d.getUint8(4);
  if (b.length !== 5 + n) return undefined;
  const name = decodeName(b.subarray(5));
  return name === undefined ? undefined : { element: d.getUint8(1), flags: d.getUint16(2), name };
}

/** C to S 0x27: a host leaving closes the room. */
export function encodeRoomLeave(): Uint8Array {
  return Uint8Array.of(LobbyFrame.ROOM_LEAVE);
}
export function isRoomLeave(b: Uint8Array): boolean {
  return b.length === 1 && b[0] === LobbyFrame.ROOM_LEAVE;
}

/** C to S 0x22: join by code, public or private (the code is upper-cased). */
export function encodeRoomJoin(code: string): Uint8Array | undefined {
  const c = code.toUpperCase();
  return ROOM_CODE_RE.test(c) ? Uint8Array.of(LobbyFrame.ROOM_JOIN, ...Array.from(c, (ch) => ch.charCodeAt(0))) : undefined;
}

/** S to C 0x25: at most 20 rows. `undefined` when a row is invalid or there are too many. */
export function encodeLobbyRows(rows: readonly LobbyRow[]): Uint8Array | undefined {
  if (rows.length > LOBBY_MAX_ROWS) return undefined;
  const parts: Uint8Array[] = [];
  for (const r of rows) {
    const name = encodeDisplayName(r.name);
    if (name === undefined || !ROOM_CODE_RE.test(r.code) || !u8ok(r.element) || !u16ok(r.ageSec)) return undefined;
    if (!Number.isInteger(r.pingHint) || r.pingHint < 0 || r.pingHint > LOBBY_PING_HINT_MAX) return undefined;
    const p = new Uint8Array(11 + name.length);
    for (let i = 0; i < 6; i++) p[i] = r.code.charCodeAt(i);
    p[6] = r.element;
    p[7] = r.pingHint;
    new DataView(p.buffer).setUint16(8, r.ageSec);
    p[10] = name.length;
    p.set(name, 11);
    parts.push(p);
  }
  const out = new Uint8Array(2 + parts.reduce((s, p) => s + p.length, 0));
  out[0] = LobbyFrame.LOBBY_ROWS;
  out[1] = rows.length;
  let at = 2;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
export function decodeLobbyRows(b: Uint8Array): LobbyRow[] | undefined {
  if (b.length < 2 || b[0] !== LobbyFrame.LOBBY_ROWS) return undefined;
  const n = b[1] ?? 0;
  if (n > LOBBY_MAX_ROWS) return undefined;
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const rows: LobbyRow[] = [];
  let at = 2;
  for (let i = 0; i < n; i++) {
    if (at + 11 > b.length) return undefined;
    const len = d.getUint8(at + 10);
    if (at + 11 + len > b.length) return undefined;
    const code = String.fromCharCode(...b.subarray(at, at + 6));
    const pingHint = d.getUint8(at + 7);
    const name = decodeName(b.subarray(at + 11, at + 11 + len));
    if (!ROOM_CODE_RE.test(code) || pingHint > LOBBY_PING_HINT_MAX || name === undefined) return undefined;
    rows.push({ code, element: d.getUint8(at + 6), pingHint, ageSec: d.getUint16(at + 8), name });
    at += 11 + len;
  }
  return at === b.length ? rows : undefined;
}
