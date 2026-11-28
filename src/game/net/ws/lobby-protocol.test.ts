import { describe, expect, it } from 'vitest';
import { LOBBY_MAX_ROWS, LobbyFrame } from './lobby-constants';
import {
  decodeLobbyList,
  decodeLobbyRows,
  decodeRoomOpen,
  encodeDisplayName,
  encodeLobbyList,
  encodeLobbyRows,
  encodeRoomJoin,
  encodeRoomLeave,
  encodeRoomOpen,
  isRoomLeave,
  type LobbyRow,
} from './lobby-protocol';

const ok = <T,>(v: T | undefined): T => {
  if (v === undefined) throw new Error('undefined');
  return v;
};
const row = (i: number, name = 'Ada'): LobbyRow => ({ code: 'ABC234', element: i % 4, pingHint: i % 5, ageSec: i * 7, name });

describe('lobby-protocol', () => {
  it('round-trips LOBBY_LIST', () => {
    expect(encodeLobbyList()).toEqual(Uint8Array.of(0x24, 0));
    expect(decodeLobbyList(ok(encodeLobbyList(3)))).toEqual({ filter: 3 });
    expect(encodeLobbyList(256)).toBeUndefined();
    expect(decodeLobbyList(Uint8Array.of(0x24))).toBeUndefined();
    expect(decodeLobbyList(Uint8Array.of(0x24, 0, 0))).toBeUndefined();
  });

  it('round-trips ROOM_OPEN with a UTF-8 name and big-endian flags', () => {
    const f = ok(encodeRoomOpen({ element: 2, flags: 0x0102, name: 'Zoë ★' }));
    expect([...f.subarray(0, 5)]).toEqual([0x26, 2, 1, 2, new TextEncoder().encode('Zoë ★').length]);
    expect(decodeRoomOpen(f)).toEqual({ element: 2, flags: 0x0102, name: 'Zoë ★' });
  });

  it('strips control characters and rejects empty or over-16-byte names', () => {
    expect(new TextDecoder().decode(ok(encodeDisplayName('a\u0000b\nc')))).toBe('abc');
    expect(encodeDisplayName('\u0001\u0002')).toBeUndefined();
    expect(encodeRoomOpen({ element: 0, flags: 0, name: '' })).toBeUndefined();
    expect(encodeDisplayName('a'.repeat(16))).toBeDefined();
    expect(encodeDisplayName('a'.repeat(17))).toBeUndefined();
    expect(encodeDisplayName('★★★★★★')).toBeUndefined(); // 18 bytes
  });

  it('rejects malformed ROOM_OPEN input', () => {
    const good = ok(encodeRoomOpen({ element: 1, flags: 0, name: 'Bob' }));
    expect(decodeRoomOpen(good.subarray(0, good.length - 1))).toBeUndefined(); // truncated
    expect(decodeRoomOpen(Uint8Array.of(...good, 0x41))).toBeUndefined(); // trailing byte
    expect(decodeRoomOpen(Uint8Array.of(0x26, 0, 0, 0, 0))).toBeUndefined(); // empty name
    expect(decodeRoomOpen(Uint8Array.of(0x26, 0, 0, 0, 2, 0xff, 0xfe))).toBeUndefined(); // bad utf-8
    expect(decodeRoomOpen(Uint8Array.of(0x26, 0, 0, 0, 2, 0x41, 0x07))).toBeUndefined(); // control char
    expect(decodeRoomOpen(Uint8Array.of(0x26, 0, 0, 0, 17, ...new Array<number>(17).fill(0x41)))).toBeUndefined(); // oversized
    expect(decodeRoomOpen(Uint8Array.of(0x27, 0, 0, 0, 1, 0x41))).toBeUndefined(); // wrong type
    expect(encodeRoomOpen({ element: 300, flags: 0, name: 'x' })).toBeUndefined();
    expect(encodeRoomOpen({ element: 0, flags: 70000, name: 'x' })).toBeUndefined();
  });

  it('encodes ROOM_LEAVE and ROOM_JOIN', () => {
    expect(isRoomLeave(encodeRoomLeave())).toBe(true);
    expect(isRoomLeave(Uint8Array.of(0x27, 0))).toBe(false);
    const j = ok(encodeRoomJoin('abc234'));
    expect(j[0]).toBe(LobbyFrame.ROOM_JOIN);
    expect(String.fromCharCode(...j.subarray(1))).toBe('ABC234');
    expect(encodeRoomJoin('ABCO23')).toBeUndefined();
  });

  it('round-trips LOBBY_ROWS including the empty list', () => {
    expect(decodeLobbyRows(ok(encodeLobbyRows([])))).toEqual([]);
    const rows = [row(1), row(2, 'Zoë'), row(3, 'x')];
    expect(decodeLobbyRows(ok(encodeLobbyRows(rows)))).toEqual(rows);
  });

  it('caps LOBBY_ROWS at 20 rows', () => {
    const twenty = Array.from({ length: LOBBY_MAX_ROWS }, (_, i) => row(i));
    expect(decodeLobbyRows(ok(encodeLobbyRows(twenty)))).toEqual(twenty);
    expect(encodeLobbyRows([...twenty, row(21)])).toBeUndefined();
    const raw = ok(encodeLobbyRows(twenty));
    raw[1] = 21;
    expect(decodeLobbyRows(raw)).toBeUndefined();
  });

  it('rejects malformed LOBBY_ROWS input', () => {
    const good = ok(encodeLobbyRows([row(1), row(2)]));
    for (let cut = 1; cut < good.length; cut++) expect(decodeLobbyRows(good.subarray(0, cut))).toBeUndefined();
    expect(decodeLobbyRows(Uint8Array.of(...good, 0))).toBeUndefined(); // trailing byte
    const badCode = Uint8Array.from(good);
    badCode[2] = 0x4f; // O
    expect(decodeLobbyRows(badCode)).toBeUndefined();
    const badPing = Uint8Array.from(good);
    badPing[9] = 5;
    expect(decodeLobbyRows(badPing)).toBeUndefined();
    const badUtf = Uint8Array.from(good);
    badUtf[13] = 0xff;
    expect(decodeLobbyRows(badUtf)).toBeUndefined();
    expect(encodeLobbyRows([{ ...row(1), pingHint: 5 }])).toBeUndefined();
    expect(encodeLobbyRows([{ ...row(1), name: '' }])).toBeUndefined();
    expect(decodeLobbyRows(Uint8Array.of(0x26, 0))).toBeUndefined();
  });
});
