import { CHAT_FRAME_MAX, CHAT_MAX_BYTES } from './chat-rules';
import {
  ErrorCode,
  FrameType,
  MAX_BATCH_FRAME,
  MAX_HASHES_PER_BATCH,
  MAX_INPUTS_PER_BATCH,
  MAX_SETUP_BYTES,
  MAX_SETUP_FRAME,
} from './constants';
import { LOBBY_MAX_ROWS, LOBBY_NAME_MAX, LOBBY_ROW_FIXED } from './lobby-rules';
import { CODE_LENGTH } from './rooms-rules';

/** Decoded fields per frame (docs/ONLINE-PROTOCOL.md section 4). Integers are big-endian on the wire. */
export interface FrameFields {
  hello: { ver: number; simVersion: number; resumeSession: number };
  /** `caps` (byte 7): bit0 = chat, bit1 = lobby, bit2 = rematch. */
  welcome: { ver: number; sessionId: number; resumed: number; caps: number; serverHint: number };
  queueJoin: { mode: number };
  queueLeave: object;
  queueState: { waitingSec: number };
  roomCreate: object;
  roomCreated: { code: string; ttlSec: number };
  roomJoin: { code: string };
  roomPeer: { event: number };
  /** `filter` 0 = all (others reserved, answered as 0); `flags` must equal the host's. */
  lobbyList: { filter: number; flags: number };
  /** One row per public room, newest first; `name` = 1-16 bytes of UTF-8. */
  lobbyRows: { rows: readonly LobbyRowFrame[] };
  /** Opens a public room; `name` = 1-16 bytes (UTF-8 validity is the relay's check, a tagged error, not structural). */
  roomOpen: { element: number; flags: number; pingHint: number; name: Uint8Array };
  roomLeave: object;
  /** 1 = offer, 0 = withdraw; any other value is bad-frame. */
  rematchOffer: { offer: number };
  /** 0 = peer offered, 1 = peer withdrew, 2 = peer left. */
  rematchNotice: { event: number };
  matchStart: {
    matchId: number;
    slot: number;
    seed: number;
    inputDelay: number;
    simVersion: number;
    batchEvery: number;
  };
  /** `seq` is carried but not counted (SETUP has its own ctlSeq/ackCtl stream); `blob` = one control message. */
  setup: { seq: number; ctlSeq: number; ackCtl: number; blob: Uint8Array };
  /** `packet` is the exact `encodePacket` bytes; `match` is its first byte. */
  batch: { seq: number; match: number; packet: Uint8Array };
  hash: { seq: number; matchId: number; tick: number; hash: number };
  desync: { seq: number; matchId: number; tick: number; localHash: number; remoteHash: number };
  pause: { seq: number; matchId: number; flags: number };
  peerStatus: { matchId: number; event: number; graceMs: number };
  result: {
    seq: number;
    matchId: number;
    winner: number;
    reason: number;
    ticks: number;
    finalHash: number;
  };
  resultAck: { matchId: number; status: number };
  ping: { nonce: number };
  pong: { nonce: number };
  error: { code: number; retryAfterSec: number; detail: number };
  /** `bytes` = the UTF-8 text (1-120 bytes to encode; decode also yields n = 0 so the relay can answer it as bad text). */
  chat: { match: number; seq: number; bytes: Uint8Array };
}

export interface LobbyRowFrame {
  code: string;
  element: number;
  pingHint: number;
  ageSec: number;
  name: Uint8Array;
}

export type FrameName = keyof FrameFields;
export type Frame = { [K in FrameName]: { readonly t: K } & FrameFields[K] }[FrameName];

export type DecodeResult =
  | { readonly ok: true; readonly frame: Frame }
  | {
      readonly ok: false;
      readonly code: typeof ErrorCode.badFrame | typeof ErrorCode.tooBig;
      readonly reason: string;
    };

type Kind = 'u8' | 'u16' | 'u32';
/** [field, width, optional inclusive maximum]. */
type Field = readonly [string, Kind, number?];

/** Plain fixed-layout frames. The others (room codes, SETUP, BATCH) are handled by hand. */
const FIXED: Partial<Record<FrameName, readonly Field[]>> = {
  hello: [
    ['ver', 'u8'],
    ['simVersion', 'u16'],
    ['resumeSession', 'u32'],
  ],
  welcome: [
    ['ver', 'u8'],
    ['sessionId', 'u32'],
    ['resumed', 'u8', 1],
    ['caps', 'u8'],
    ['serverHint', 'u8'],
  ],
  queueJoin: [['mode', 'u8', 0]],
  queueLeave: [],
  queueState: [['waitingSec', 'u16']],
  roomCreate: [],
  roomPeer: [['event', 'u8', 1]],
  lobbyList: [
    ['filter', 'u8'],
    ['flags', 'u16'],
  ],
  roomLeave: [],
  rematchOffer: [['offer', 'u8', 1]],
  rematchNotice: [['event', 'u8', 2]],
  matchStart: [
    ['matchId', 'u8'],
    ['slot', 'u8', 1],
    ['seed', 'u32'],
    ['inputDelay', 'u8'],
    ['simVersion', 'u16'],
    ['batchEvery', 'u8'],
  ],
  hash: [
    ['seq', 'u32'],
    ['matchId', 'u8'],
    ['tick', 'u32'],
    ['hash', 'u32'],
  ],
  desync: [
    ['seq', 'u32'],
    ['matchId', 'u8'],
    ['tick', 'u32'],
    ['localHash', 'u32'],
    ['remoteHash', 'u32'],
  ],
  pause: [
    ['seq', 'u32'],
    ['matchId', 'u8'],
    ['flags', 'u8', 3],
  ],
  peerStatus: [
    ['matchId', 'u8'],
    ['event', 'u8', 2],
    ['graceMs', 'u16'],
  ],
  result: [
    ['seq', 'u32'],
    ['matchId', 'u8'],
    ['winner', 'u8', 2],
    ['reason', 'u8', 3],
    ['ticks', 'u32'],
    ['finalHash', 'u32'],
  ],
  resultAck: [
    ['matchId', 'u8'],
    ['status', 'u8', 2],
  ],
  ping: [['nonce', 'u32']],
  pong: [['nonce', 'u32']],
  error: [
    ['code', 'u16'],
    ['retryAfterSec', 'u16'],
    ['detail', 'u16'],
  ],
};

const WIDTH: Record<Kind, number> = { u8: 1, u16: 2, u32: 4 };
const NAME_BY_TYPE = new Map<number, FrameName>(
  Object.entries(FrameType).map(([k, v]) => [v, k as FrameName]),
);
const fixedSize = (fields: readonly Field[]): number => fields.reduce((n, f) => n + WIDTH[f[1]], 1);

/** Frame types a client may send / a client may receive (spec section 4 "Dir"). */
const C2S = new Set<FrameName>([
  'hello',
  'queueJoin',
  'queueLeave',
  'roomCreate',
  'roomJoin',
  'lobbyList',
  'roomOpen',
  'roomLeave',
  'rematchOffer',
  'setup',
  'batch',
  'hash',
  'desync',
  'pause',
  'result',
  'ping',
  'chat',
]);
const S2C = new Set<FrameName>([
  'welcome',
  'queueState',
  'roomCreated',
  'roomPeer',
  'lobbyRows',
  'rematchNotice',
  'matchStart',
  'setup',
  'batch',
  'pause',
  'peerStatus',
  'resultAck',
  'pong',
  'error',
  'chat',
]);

const fail = (
  code: typeof ErrorCode.badFrame | typeof ErrorCode.tooBig,
  reason: string,
): DecodeResult => ({ ok: false, code, reason });
const ok = (frame: Frame): DecodeResult => ({ ok: true, frame });

function maxFrameSize(name: FrameName): number {
  if (name === 'batch') return MAX_BATCH_FRAME;
  if (name === 'setup') return MAX_SETUP_FRAME;
  if (name === 'chat') return CHAT_FRAME_MAX;
  if (name === 'roomJoin') return 1 + CODE_LENGTH;
  if (name === 'roomOpen') return 6 + LOBBY_NAME_MAX;
  if (name === 'lobbyRows') return 2 + LOBBY_MAX_ROWS * (LOBBY_ROW_FIXED + LOBBY_NAME_MAX);
  if (name === 'roomCreated') return 1 + CODE_LENGTH + 2;
  return fixedSize(FIXED[name] ?? []);
}

/** Validates a BATCH payload exactly as `decodePacket` does (12 + 4n + 8m bytes, n <= 64, m <= 4) without interpreting inputs. */
function batchLengthOk(p: Uint8Array): boolean {
  if (p.length < 12) return false;
  const n = p[10] as number;
  if (n > MAX_INPUTS_PER_BATCH || p.length < 12 + 4 * n) return false;
  const m = p[11 + 4 * n] as number;
  return m <= MAX_HASHES_PER_BATCH && p.length === 12 + 4 * n + 8 * m;
}

function readCode(dv: DataView, at: number): string | undefined {
  let s = '';
  for (let i = 0; i < CODE_LENGTH; i++) {
    let c = dv.getUint8(at + i);
    if (c >= 0x61 && c <= 0x7a) c -= 0x20;
    if (c < 0x21 || c > 0x7e) return undefined;
    s += String.fromCharCode(c);
  }
  return s;
}

/**
 * Decodes one binary frame. Never throws: anything wrong comes back as `{ ok: false }` with the error code to answer
 * (`too-big` when over the frame's cap, `bad-frame` otherwise). `dir` limits the accepted types: 'c2s' is what the
 * server accepts from a client, 's2c' what a client accepts from the server; omit it to accept all.
 */
export function decodeFrame(buf: Uint8Array, dir?: 'c2s' | 's2c'): DecodeResult {
  if (buf.length === 0) return fail(ErrorCode.badFrame, 'empty frame');
  const name = NAME_BY_TYPE.get(buf[0] as number);
  if (name === undefined) return fail(ErrorCode.badFrame, 'unknown type');
  if (dir !== undefined && !(dir === 'c2s' ? C2S : S2C).has(name))
    return fail(ErrorCode.badFrame, 'type not allowed in this direction');
  // A ROOM_OPEN of any wrong length is bad-frame (spec 4.6), decided structurally below, never too-big.
  if (name !== 'roomOpen' && buf.length > maxFrameSize(name)) return fail(ErrorCode.tooBig, 'frame too big');
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const fixed = FIXED[name];
  if (fixed !== undefined) {
    if (buf.length !== fixedSize(fixed)) return fail(ErrorCode.badFrame, 'wrong length');
    const out: Record<string, unknown> = { t: name };
    let o = 1;
    for (const [field, kind, max] of fixed) {
      const v = kind === 'u8' ? dv.getUint8(o) : kind === 'u16' ? dv.getUint16(o) : dv.getUint32(o);
      if (max !== undefined && v > max) return fail(ErrorCode.badFrame, `${field} out of range`);
      out[field] = v;
      o += WIDTH[kind];
    }
    return ok(out as unknown as Frame);
  }
  if (name === 'roomJoin' || name === 'roomCreated') {
    if (buf.length !== maxFrameSize(name)) return fail(ErrorCode.badFrame, 'wrong length');
    const code = readCode(dv, 1);
    if (code === undefined) return fail(ErrorCode.badFrame, 'bad code characters');
    return ok(
      name === 'roomJoin'
        ? { t: name, code }
        : { t: name, code, ttlSec: dv.getUint16(1 + CODE_LENGTH) },
    );
  }
  if (name === 'roomOpen') {
    if (buf.length < 6) return fail(ErrorCode.badFrame, 'short room open');
    const n = buf[5] as number;
    if (n < 1 || n > LOBBY_NAME_MAX) return fail(ErrorCode.badFrame, 'name length out of range');
    if (buf.length !== 6 + n) return fail(ErrorCode.badFrame, 'wrong length');
    return ok({
      t: 'roomOpen',
      element: buf[1] as number,
      flags: dv.getUint16(2),
      pingHint: buf[4] as number,
      name: buf.slice(6),
    });
  }
  if (name === 'lobbyRows') {
    if (buf.length < 2) return fail(ErrorCode.badFrame, 'short rows');
    const count = buf[1] as number;
    if (count > LOBBY_MAX_ROWS) return fail(ErrorCode.badFrame, 'too many rows');
    const rows: LobbyRowFrame[] = [];
    let at = 2;
    for (let i = 0; i < count; i++) {
      if (at + LOBBY_ROW_FIXED > buf.length) return fail(ErrorCode.badFrame, 'short row');
      const code = readCode(dv, at);
      if (code === undefined) return fail(ErrorCode.badFrame, 'bad code characters');
      const n = buf[at + LOBBY_ROW_FIXED - 1] as number;
      if (n < 1 || n > LOBBY_NAME_MAX) return fail(ErrorCode.badFrame, 'name length out of range');
      if (at + LOBBY_ROW_FIXED + n > buf.length) return fail(ErrorCode.badFrame, 'short row');
      rows.push({
        code,
        element: buf[at + CODE_LENGTH] as number,
        pingHint: buf[at + CODE_LENGTH + 1] as number,
        ageSec: dv.getUint16(at + CODE_LENGTH + 2),
        name: buf.slice(at + LOBBY_ROW_FIXED, at + LOBBY_ROW_FIXED + n),
      });
      at += LOBBY_ROW_FIXED + n;
    }
    if (at !== buf.length) return fail(ErrorCode.badFrame, 'wrong length');
    return ok({ t: 'lobbyRows', rows });
  }
  if (name === 'setup') {
    if (buf.length < 9) return fail(ErrorCode.badFrame, 'short setup');
    const n = dv.getUint16(7);
    if (n > MAX_SETUP_BYTES) return fail(ErrorCode.tooBig, 'setup blob too big');
    if (buf.length !== 9 + n) return fail(ErrorCode.badFrame, 'wrong length');
    return ok({
      t: 'setup',
      seq: dv.getUint32(1),
      ctlSeq: dv.getUint8(5),
      ackCtl: dv.getUint8(6),
      blob: buf.slice(9),
    });
  }
  if (name === 'chat') {
    if (buf.length < 4) return fail(ErrorCode.badFrame, 'short chat');
    const n = buf[3] as number;
    if (n > CHAT_MAX_BYTES) return fail(ErrorCode.tooBig, 'chat text too big');
    if (buf.length !== 4 + n) return fail(ErrorCode.badFrame, 'wrong length');
    return ok({ t: 'chat', match: buf[1] as number, seq: buf[2] as number, bytes: buf.slice(4) });
  }
  // batch
  if (buf.length < 5 + 12) return fail(ErrorCode.badFrame, 'short batch');
  const packet = buf.slice(5);
  if (!batchLengthOk(packet)) return fail(ErrorCode.badFrame, 'bad batch layout');
  return ok({ t: 'batch', seq: dv.getUint32(1), match: packet[0] as number, packet });
}

/** Encodes one frame. Programmer errors (oversized blob or packet, wrong code length) throw RangeError; decoding is the untrusted side. */
export function encodeFrame(frame: Frame): Uint8Array {
  const f = frame as { t: FrameName } & Record<string, unknown>;
  const type = FrameType[f.t];
  const fixed = FIXED[f.t];
  if (fixed !== undefined) {
    const buf = new Uint8Array(fixedSize(fixed));
    const dv = new DataView(buf.buffer);
    buf[0] = type;
    let o = 1;
    for (const [field, kind] of fixed) {
      const v = (f[field] ?? (field === 'caps' ? 0 : undefined)) as number;
      if (kind === 'u8') dv.setUint8(o, v);
      else if (kind === 'u16') dv.setUint16(o, v);
      else dv.setUint32(o, v);
      o += WIDTH[kind];
    }
    return buf;
  }
  if (f.t === 'roomJoin' || f.t === 'roomCreated') {
    const code = f['code'] as string;
    if (code.length !== CODE_LENGTH) throw new RangeError('room code length');
    const buf = new Uint8Array(f.t === 'roomJoin' ? 1 + CODE_LENGTH : 1 + CODE_LENGTH + 2);
    buf[0] = type;
    for (let i = 0; i < CODE_LENGTH; i++) buf[1 + i] = code.charCodeAt(i) & 0x7f;
    if (f.t === 'roomCreated')
      new DataView(buf.buffer).setUint16(1 + CODE_LENGTH, f['ttlSec'] as number);
    return buf;
  }
  if (f.t === 'roomOpen') {
    const name = f['name'] as Uint8Array;
    if (name.length < 1 || name.length > LOBBY_NAME_MAX) throw new RangeError('room name length');
    const buf = new Uint8Array(6 + name.length);
    const dv = new DataView(buf.buffer);
    buf[0] = type;
    buf[1] = f['element'] as number;
    dv.setUint16(2, f['flags'] as number);
    buf[4] = f['pingHint'] as number;
    buf[5] = name.length;
    buf.set(name, 6);
    return buf;
  }
  if (f.t === 'lobbyRows') {
    const rows = f['rows'] as readonly LobbyRowFrame[];
    if (rows.length > LOBBY_MAX_ROWS) throw new RangeError('too many lobby rows');
    let size = 2;
    for (const r of rows) {
      if (r.code.length !== CODE_LENGTH) throw new RangeError('room code length');
      if (r.name.length < 1 || r.name.length > LOBBY_NAME_MAX) throw new RangeError('room name length');
      size += LOBBY_ROW_FIXED + r.name.length;
    }
    const buf = new Uint8Array(size);
    const dv = new DataView(buf.buffer);
    buf[0] = type;
    buf[1] = rows.length;
    let at = 2;
    for (const r of rows) {
      for (let i = 0; i < CODE_LENGTH; i++) buf[at + i] = r.code.charCodeAt(i) & 0x7f;
      buf[at + CODE_LENGTH] = r.element;
      buf[at + CODE_LENGTH + 1] = r.pingHint;
      dv.setUint16(at + CODE_LENGTH + 2, r.ageSec);
      buf[at + LOBBY_ROW_FIXED - 1] = r.name.length;
      buf.set(r.name, at + LOBBY_ROW_FIXED);
      at += LOBBY_ROW_FIXED + r.name.length;
    }
    return buf;
  }
  if (f.t === 'setup') {
    const blob = f['blob'] as Uint8Array;
    if (blob.length > MAX_SETUP_BYTES) throw new RangeError('setup blob too big');
    const buf = new Uint8Array(9 + blob.length);
    const dv = new DataView(buf.buffer);
    buf[0] = type;
    dv.setUint32(1, f['seq'] as number);
    dv.setUint8(5, f['ctlSeq'] as number);
    dv.setUint8(6, f['ackCtl'] as number);
    dv.setUint16(7, blob.length);
    buf.set(blob, 9);
    return buf;
  }
  if (f.t === 'chat') {
    const bytes = f['bytes'] as Uint8Array;
    if (bytes.length < 1 || bytes.length > CHAT_MAX_BYTES) throw new RangeError('chat text length');
    const buf = new Uint8Array(4 + bytes.length);
    buf[0] = type;
    buf[1] = f['match'] as number;
    buf[2] = f['seq'] as number;
    buf[3] = bytes.length;
    buf.set(bytes, 4);
    return buf;
  }
  const packet = f['packet'] as Uint8Array;
  if (!batchLengthOk(packet)) throw new RangeError('batch packet layout');
  const buf = new Uint8Array(5 + packet.length);
  buf[0] = type;
  new DataView(buf.buffer).setUint32(1, f['seq'] as number);
  buf.set(packet, 5);
  return buf;
}
