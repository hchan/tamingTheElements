/**
 * In-memory lobby relay double for tests (docs/ONLINE-PROTOCOL.md 4b): frames 0x24-0x27 with the relay's rules, no sockets.
 * Time comes from an injected clock (ms), never `Date`. Room codes are deterministic ('AAAAA2', 'AAAAA3', ...).
 */
import { SIM_VERSION } from '@core/index';
import { ROOM_CODE_RE } from '../relay';
import {
  LOBBY_LIST_TYPE, LOBBY_MAX_ROWS, LOBBY_NAME_DETAIL, LOBBY_NAME_MAX, LOBBY_RATE_LIMITED, LOBBY_ROWS_TYPE, LOBBY_CAP_BIT, MAX_PUBLIC_ROOMS,
  ROOM_JOIN_TYPE, ROOM_LEAVE_TYPE, ROOM_OPEN_TYPE, decodeLobbyList, decodeRoomJoin, decodeRoomOpen, encodeLobbyRows, isRoomLeave, type LobbyRow,
} from './lobby-protocol';
import { decodeFrame, encodeFrame } from './wire';

/**
 * A raw WELCOME frame (type 0x02, 9 bytes) as `decodeLobby` reads it: `ver` at byte 1, session id (u32 big-endian, fixed 1) at bytes 2-5,
 * resumed flag (0) at byte 6, `caps` at byte 7, one reserved byte. The caller passes PROTOCOL_VERSION as `ver`.
 */
export function fakeWelcome(caps: number, ver: number): Uint8Array {
  return Uint8Array.of(0x02, ver, 0, 0, 0, 1, 0, caps, 0);
}

const FAKE_LOBBY_LIST_GAP_MS = 2000;
export const FAKE_ROOM_CREATED_TYPE = 0x21;
const FAKE_ROOM_TTL_SEC = 600;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export interface FakeLobbyOptions {
  /** Milliseconds; defaults to a fixed 0 so a test that forgets it stays deterministic. */
  readonly now?: () => number;
  /** WELCOME caps bit 1: the lobby is on. Default true. */
  readonly lobby?: boolean;
  readonly maxRooms?: number;
  /** A ROOM_JOIN that takes a room sends MATCH_START to host (slot 0) and guest (slot 1), as the real relay does. Default false (join only records the guest). */
  readonly matchOnJoin?: boolean;
}

export const FAKE_MATCH_START_TYPE = 0x30;
const FAKE_SIM_VERSION = SIM_VERSION;

interface Room { readonly code: string; readonly element: number; readonly flags: number; readonly pingHint: number; readonly name: Uint8Array; readonly openedMs: number; readonly host: FakeLobbyConnection; guest?: FakeLobbyConnection }

export class FakeLobbyConnection {
  /** Frames the relay sent to this client, in order. */
  readonly sent: Uint8Array[] = [];
  /** Close code once the relay closed the link. */
  closeCode: number | undefined;
  /** @internal */ lastListMs: number | undefined;
  /** @internal */ room: Room | undefined;
  constructor(private readonly relay: FakeLobbyRelay) {}
  get closed(): boolean { return this.closeCode !== undefined; }
  /** Client to relay. Ignored after a close. */
  send(frame: Uint8Array): void { if (!this.closed) this.relay.receive(this, frame); }
  /** Client hangs up: its open room closes. */
  disconnect(): void { this.relay.drop(this); }
  /** Decoded ERROR frames received so far. */
  errors(): { code: number; retryAfterSec: number; detail: number }[] {
    const out: { code: number; retryAfterSec: number; detail: number }[] = [];
    for (const b of this.sent) { const f = decodeFrame(b); if (f?.t === 'error') out.push({ code: f.code, retryAfterSec: f.retryAfterSec, detail: f.detail }); }
    return out;
  }
}

export class FakeLobbyRelay {
  private readonly now: () => number;
  private readonly lobby: boolean;
  private readonly maxRooms: number;
  private readonly matchOnJoin: boolean;
  private nextMatch = 1;
  private readonly rooms: Room[] = [];
  private nextCode = 0;

  constructor(o: FakeLobbyOptions = {}) {
    this.now = o.now ?? ((): number => 0);
    this.lobby = o.lobby ?? true;
    this.maxRooms = o.maxRooms ?? MAX_PUBLIC_ROOMS;
    this.matchOnJoin = o.matchOnJoin ?? false;
  }

  /** The `caps` a WELCOME carries. */
  get caps(): number { return this.lobby ? LOBBY_CAP_BIT : 0; }
  get roomCount(): number { return this.rooms.length; }
  roomCodes(): string[] { return this.rooms.map((r) => r.code); }

  connect(): FakeLobbyConnection { return new FakeLobbyConnection(this); }

  /** @internal */
  receive(c: FakeLobbyConnection, b: Uint8Array): void {
    const t = b[0];
    this.expire();
    if (t === ROOM_JOIN_TYPE) { this.join(c, b); return; }
    if (t !== LOBBY_LIST_TYPE && t !== ROOM_OPEN_TYPE && t !== ROOM_LEAVE_TYPE) return;
    if (!this.lobby) { this.close(c, 4001); return; }
    if (t === LOBBY_LIST_TYPE) { this.list(c, b); return; }
    if (t === ROOM_OPEN_TYPE) { this.open(c, b); return; }
    if (!isRoomLeave(b)) { this.close(c, 4001); return; }
    if (!c.room) { this.error(c, 6, 0, 0); return; }
    this.remove(c.room);
  }

  /** @internal */
  drop(c: FakeLobbyConnection): void {
    if (c.room) this.remove(c.room);
    if (!c.closed) c.closeCode = 1000;
  }

  /** Rooms past their life are gone (the host's own record too, so it may open again). */
  private expire(): void {
    const t = this.now();
    for (const r of [...this.rooms]) if (t - r.openedMs >= FAKE_ROOM_TTL_SEC * 1000) this.remove(r);
  }

  /** ROOM_JOIN: unknown or expired code is ERROR 6, a room that already has its guest is ERROR 7. MATCH_START follows only with `matchOnJoin`. */
  private join(c: FakeLobbyConnection, b: Uint8Array): void {
    const code = decodeRoomJoin(b);
    if (!code) { this.close(c, 4001); return; }
    const r = this.rooms.find((x) => x.code === code);
    if (!r) { this.error(c, 6, 0, 0); return; }
    if (r.guest || r.host === c) { this.error(c, r.guest ? 7 : 5, 0, 0); return; }
    r.guest = c;
    if (this.matchOnJoin) this.start(r, c);
  }

  /** MATCH_START to both sides (slot 0 host, 1 guest); the room leaves the list. Input delay 2, sim version 86, batch every tick. */
  private start(r: Room, guest: FakeLobbyConnection): void {
    const id = this.nextMatch++ & 0xff;
    [r.host, guest].forEach((side, slot) => {
      const b = new Uint8Array(11);
      b[0] = FAKE_MATCH_START_TYPE; b[1] = id; b[2] = slot;
      new DataView(b.buffer).setUint32(3, 0xabcdef01);
      b[7] = 2; new DataView(b.buffer).setUint16(8, FAKE_SIM_VERSION); b[10] = 1;
      side.sent.push(b);
    });
    this.remove(r);
  }

  private list(c: FakeLobbyConnection, b: Uint8Array): void {
    const req = decodeLobbyList(b);
    if (!req) { this.close(c, 4001); return; }
    const t = this.now();
    if (c.lastListMs !== undefined && t - c.lastListMs < FAKE_LOBBY_LIST_GAP_MS) {
      this.error(c, LOBBY_RATE_LIMITED, Math.ceil((FAKE_LOBBY_LIST_GAP_MS - (t - c.lastListMs)) / 1000), 0); return;
    }
    c.lastListMs = t;
    const rows: LobbyRow[] = this.rooms.filter((r) => r.flags === req.flags && !r.guest).reverse().slice(0, LOBBY_MAX_ROWS)
      .map((r) => ({ code: r.code, element: r.element, pingHint: r.pingHint, ageSec: Math.min(0xffff, Math.floor((t - r.openedMs) / 1000)), name: r.name }));
    c.sent.push(encodeLobbyRows(rows) ?? Uint8Array.of(LOBBY_ROWS_TYPE, 0));
  }

  private open(c: FakeLobbyConnection, b: Uint8Array): void {
    const o = decodeRoomOpen(b);
    if (!o) { this.close(c, 4001); return; }
    if (c.room) { this.error(c, 5, 0, 0); return; }
    if (!validName(o.name)) { this.error(c, 1, 0, LOBBY_NAME_DETAIL); return; }
    if (this.rooms.length >= this.maxRooms) { this.error(c, 8, 0, 0); return; }
    const room: Room = { code: this.mintCode(), element: o.element, flags: o.flags, pingHint: o.pingHint, name: o.name, openedMs: this.now(), host: c };
    this.rooms.push(room);
    c.room = room;
    const out = new Uint8Array(9);
    out[0] = FAKE_ROOM_CREATED_TYPE;
    for (let i = 0; i < 6; i++) out[1 + i] = room.code.charCodeAt(i);
    new DataView(out.buffer).setUint16(7, FAKE_ROOM_TTL_SEC);
    c.sent.push(out);
  }

  private mintCode(): string {
    for (;;) {
      let n = this.nextCode++;
      let s = '';
      for (let i = 0; i < 6; i++) { s = CODE_ALPHABET.charAt(n % CODE_ALPHABET.length) + s; n = Math.floor(n / CODE_ALPHABET.length); }
      // Start past the all-A prefix so the code never looks like a placeholder; skip anything the real alphabet rejects.
      if (ROOM_CODE_RE.test(s) && !this.rooms.some((r) => r.code === s)) return s;
    }
  }

  private remove(r: Room): void {
    const i = this.rooms.indexOf(r);
    if (i >= 0) this.rooms.splice(i, 1);
    r.host.room = undefined;
  }

  private error(c: FakeLobbyConnection, code: number, retryAfterSec: number, detail: number): void {
    c.sent.push(encodeFrame({ t: 'error', code, retryAfterSec, detail }));
  }

  private close(c: FakeLobbyConnection, code: number): void {
    if (c.room) this.remove(c.room);
    this.error(c, 1, 0, 0);
    c.closeCode = code;
  }
}

/** Name text rules of the relay: valid UTF-8, no control characters, not all blank. */
function validName(b: Uint8Array): boolean {
  if (b.length < 1 || b.length > LOBBY_NAME_MAX) return false;
  let s: string;
  try { s = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return false; }
  // eslint-disable-next-line no-control-regex -- rejects C0/C1 control characters in lobby text
  return !/[\u0000-\u001f\u007f-\u009f]/.test(s) && s.trim().length > 0;
}

