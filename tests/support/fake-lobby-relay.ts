/**
 * In-memory lobby relay double (ideas/in-progress/lobby-02-fake-relay.md). It mirrors the backend lobby design so the client
 * lobby slices can be tested without a server: host, join, list, leave, room-scoped frames and chat, expiry on an injected
 * clock. Plain local types on purpose: lobby-01 owns the real protocol file, swap `LOBBY_ERRORS` for its codec constants then.
 * All numbers live in `LOBBY_LIMITS` (they may move when the server spec lands). No network, no wall clock, no hosts.
 */

export const LOBBY_LIMITS = {
  /** A room is dropped this long after it was opened. */
  roomTtlMs: 600_000,
  /** A room whose host sent nothing for this long is hidden from the list and cannot be joined. */
  staleMs: 90_000,
  listMax: 20,
  /** At most one LOBBY_LIST per connection in this window. */
  listIntervalMs: 2000,
  nameMaxBytes: 16,
  chatMaxBytes: 120,
  chatBurst: 3,
  chatRefillMs: 1000,
  /** pingHint is a bucket 0..pingBuckets-1, one bucket per pingBucketMs of simulated latency. */
  pingBuckets: 5,
  pingBucketMs: 50,
} as const;

/** Error ids of the backend design; `badRequest` has no id in the design yet (placeholder). */
export const LOBBY_ERRORS = {
  badRequest: 0x0001,
  busy: 0x0005,
  noRoom: 0x0006,
  rateLimited: 0x0009,
  simMismatch: 0x000a,
  roomFull: 0x000f,
} as const;
export type LobbyErrorName = keyof typeof LOBBY_ERRORS;

export interface LobbyRow {
  readonly code: string;
  readonly name: string;
  readonly element: number;
  readonly pingHint: number;
}
export type LobbyEvent =
  | { readonly type: 'peer-joined' }
  | { readonly type: 'peer-left' }
  | { readonly type: 'room-expired' }
  | { readonly type: 'frame'; readonly data: Uint8Array }
  | { readonly type: 'chat'; readonly from: 'host' | 'guest'; readonly line: string };
export type LobbyResult<T = object> = ({ readonly ok: true } & T) | { readonly ok: false; readonly error: LobbyErrorName; readonly id: number };

export interface HostRequest {
  readonly name: string;
  readonly element: number;
  readonly flags: number;
  readonly simVersion: number;
  /** Default true. Private rooms are never listed; they are joined by code. */
  readonly public?: boolean;
}

interface Room {
  readonly code: string;
  readonly name: string;
  readonly element: number;
  readonly flags: number;
  readonly simVersion: number;
  readonly isPublic: boolean;
  readonly openedAt: number;
  lastSeen: number;
  readonly host: FakeLobbyConn;
  guest: FakeLobbyConn | null;
}

const enc = new TextEncoder();
const bytes = (s: string): number => enc.encode(s).length;
// eslint-disable-next-line no-control-regex -- the pattern matches control bytes on purpose
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/g;

const fail = (error: LobbyErrorName): { ok: false; error: LobbyErrorName; id: number } => ({ ok: false, error, id: LOBBY_ERRORS[error] });

export class FakeLobbyConn {
  /** Everything the relay pushed to this connection, oldest first. */
  readonly events: LobbyEvent[] = [];
  room: Room | null = null;
  private lastList = -Infinity;
  private chatTokens: number = LOBBY_LIMITS.chatBurst;
  private chatAt = 0;

  constructor(private readonly relay: FakeLobbyRelay, readonly latencyMs: number) {}

  host(req: HostRequest): LobbyResult<{ code: string }> { return this.relay.open(this, req); }
  join(code: string, simVersion: number): LobbyResult { return this.relay.join(this, code, simVersion); }
  list(simVersion: number, flags: number): LobbyResult<{ rows: LobbyRow[] }> { return this.relay.list(this, simVersion, flags); }
  leave(): void { this.relay.leave(this); }
  /** Match traffic: relayed to the other side; a host frame also refreshes the room's last-seen. */
  send(data: Uint8Array): void { this.relay.frame(this, data); }
  chat(line: string): LobbyResult { return this.relay.chat(this, line); }

  /** @internal relay use */
  allowList(now: number): boolean {
    if (now - this.lastList < LOBBY_LIMITS.listIntervalMs) return false;
    this.lastList = now;
    return true;
  }
  /** @internal relay use: token bucket, burst chatBurst, one token per chatRefillMs. */
  allowChat(now: number): boolean {
    const refill = Math.floor((now - this.chatAt) / LOBBY_LIMITS.chatRefillMs);
    if (refill > 0) {
      this.chatTokens = Math.min(LOBBY_LIMITS.chatBurst, this.chatTokens + refill);
      this.chatAt += refill * LOBBY_LIMITS.chatRefillMs;
    }
    if (this.chatTokens <= 0) return false;
    if (this.chatTokens === LOBBY_LIMITS.chatBurst) this.chatAt = now;
    this.chatTokens -= 1;
    return true;
  }
}

export class FakeLobbyRelay {
  private readonly rooms = new Map<string, Room>();
  private seq = 0;

  /** `now` is the injected clock in ms (a test advances it by hand); `makeCode` overrides the deterministic codes. */
  constructor(private readonly now: () => number, private readonly makeCode: (n: number) => string = defaultCode) {}

  connect(latencyMs = 0): FakeLobbyConn { return new FakeLobbyConn(this, latencyMs); }
  /** Number of rooms alive right now (after expiry). */
  roomCount(): number { this.sweep(); return this.rooms.size; }

  open(conn: FakeLobbyConn, req: HostRequest): LobbyResult<{ code: string }> {
    this.sweep();
    if (conn.room) return fail('busy');
    const name = req.name.replace(CONTROL, '');
    if (name.length === 0 || bytes(name) > LOBBY_LIMITS.nameMaxBytes) return fail('badRequest');
    const code = this.makeCode(this.seq++);
    const t = this.now();
    const room: Room = {
      code, name, element: req.element, flags: req.flags, simVersion: req.simVersion,
      isPublic: req.public ?? true, openedAt: t, lastSeen: t, host: conn, guest: null,
    };
    this.rooms.set(code, room);
    conn.room = room;
    return { ok: true, code };
  }

  list(conn: FakeLobbyConn, simVersion: number, flags: number): LobbyResult<{ rows: LobbyRow[] }> {
    this.sweep();
    if (!conn.allowList(this.now())) return fail('rateLimited');
    const rows: LobbyRow[] = [];
    for (const r of this.rooms.values()) {
      if (rows.length >= LOBBY_LIMITS.listMax) break;
      if (!r.isPublic || r.guest || r.simVersion !== simVersion || r.flags !== flags || this.stale(r)) continue;
      const pingHint = Math.min(LOBBY_LIMITS.pingBuckets - 1, Math.floor(r.host.latencyMs / LOBBY_LIMITS.pingBucketMs));
      rows.push({ code: r.code, name: r.name, element: r.element, pingHint });
    }
    return { ok: true, rows };
  }

  join(conn: FakeLobbyConn, code: string, simVersion: number): LobbyResult {
    this.sweep();
    if (conn.room) return fail('busy');
    const room = this.rooms.get(code);
    if (!room || this.stale(room)) return fail('noRoom');
    if (room.simVersion !== simVersion) return fail('simMismatch');
    if (room.guest) return fail('roomFull');
    room.guest = conn;
    conn.room = room;
    room.host.events.push({ type: 'peer-joined' });
    return { ok: true };
  }

  leave(conn: FakeLobbyConn): void {
    const room = conn.room;
    if (!room) return;
    conn.room = null;
    if (room.host === conn) {
      this.rooms.delete(room.code);
      if (room.guest) { room.guest.room = null; room.guest.events.push({ type: 'peer-left' }); }
    } else {
      // Judgement call: the room reopens for the next guest while the host keeps it alive.
      room.guest = null;
      room.host.events.push({ type: 'peer-left' });
    }
  }

  frame(conn: FakeLobbyConn, data: Uint8Array): void {
    this.sweep();
    const room = conn.room;
    if (!room) return;
    if (room.host === conn) {
      room.lastSeen = this.now();
      room.guest?.events.push({ type: 'frame', data });
    } else {
      room.host.events.push({ type: 'frame', data });
    }
  }

  chat(conn: FakeLobbyConn, line: string): LobbyResult {
    this.sweep();
    const room = conn.room;
    if (!room?.guest) return fail('noRoom');
    const n = bytes(line);
    if (n < 1 || n > LOBBY_LIMITS.chatMaxBytes) return fail('badRequest');
    if (!conn.allowChat(this.now())) return fail('rateLimited');
    const from = room.host === conn ? 'host' : 'guest';
    (from === 'host' ? room.guest : room.host).events.push({ type: 'chat', from, line });
    return { ok: true };
  }

  private stale(r: Room): boolean { return this.now() - r.lastSeen > LOBBY_LIMITS.staleMs; }

  /** Drop rooms past the TTL and tell their members. */
  private sweep(): void {
    const t = this.now();
    for (const r of [...this.rooms.values()]) {
      if (t - r.openedAt < LOBBY_LIMITS.roomTtlMs) continue;
      this.rooms.delete(r.code);
      for (const c of [r.host, r.guest]) {
        if (!c) continue;
        c.room = null;
        c.events.push({ type: 'room-expired' });
      }
    }
  }
}

function defaultCode(n: number): string {
  let s = '';
  let v = n;
  for (let i = 0; i < 4; i++) { s = String.fromCharCode(65 + (v % 26)) + s; v = Math.floor(v / 26); }
  return s;
}
