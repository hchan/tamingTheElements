import { describe, expect, it } from 'vitest';
import {
  LOBBY_CAP_BIT, decodeLobbyList, decodeLobbyRows, decodeRoomJoin, decodeRoomOpen, encodeLobbyList, encodeLobbyRows, encodeRoomJoin, encodeRoomLeave, encodeRoomOpen,
  isRoomLeave, lobbySupported, nameBytes, nameText,
} from './lobby-protocol';

describe('lobby protocol', () => {
  it('LOBBY_LIST round-trips and is exactly 4 bytes', () => {
    const b = encodeLobbyList(0x0102) as Uint8Array;
    expect([...b]).toEqual([0x24, 0, 1, 2]);
    expect(decodeLobbyList(b)).toEqual({ filter: 0, flags: 0x0102 });
    expect(decodeLobbyList(b.subarray(0, 3))).toBeUndefined();
    expect(encodeLobbyList(0x10000)).toBeUndefined();
  });
  it('ROOM_OPEN round-trips; wrong length or name size is rejected', () => {
    const name = nameBytes('Ünï room');
    const b = encodeRoomOpen({ element: 2, flags: 7, pingHint: 3, name }) as Uint8Array;
    expect(b.length).toBe(6 + name.length);
    const back = decodeRoomOpen(b);
    expect(back && { ...back, name: nameText(back.name) }).toEqual({ element: 2, flags: 7, pingHint: 3, name: 'Ünï room' });
    expect(decodeRoomOpen(new Uint8Array([...b, 0]))).toBeUndefined();
    expect(decodeRoomOpen(b.subarray(0, b.length - 1))).toBeUndefined();
    expect(encodeRoomOpen({ element: 0, flags: 0, pingHint: 0, name: new Uint8Array(0) })).toBeUndefined();
    expect(encodeRoomOpen({ element: 0, flags: 0, pingHint: 0, name: new Uint8Array(17) })).toBeUndefined();
    expect(decodeRoomOpen(Uint8Array.of(0x26, 0, 0, 0, 0, 0))).toBeUndefined();
    expect(encodeRoomOpen({ element: 0, flags: 0, pingHint: 0, name: new Uint8Array(16).fill(65) })?.length).toBe(22);
  });
  it('ROOM_LEAVE is one byte', () => {
    expect(isRoomLeave(encodeRoomLeave())).toBe(true);
    expect(isRoomLeave(Uint8Array.of(0x27, 0))).toBe(false);
  });
  it('LOBBY_ROWS round-trips, including empty and the 542-byte maximum', () => {
    expect(decodeLobbyRows(encodeLobbyRows([]) as Uint8Array)).toEqual([]);
    const rows = Array.from({ length: 20 }, (_, i) => ({ code: 'ABCDEF', element: i % 4, pingHint: 2, ageSec: 65535 - i, name: new Uint8Array(16).fill(66) }));
    const b = encodeLobbyRows(rows) as Uint8Array;
    expect(b.length).toBe(542);
    expect(decodeLobbyRows(b)).toEqual(rows);
    expect(encodeLobbyRows([...rows, rows[0] as (typeof rows)[number]])).toBeUndefined();
  });
  it('LOBBY_ROWS rejects wrong lengths, bad codes and long names', () => {
    const one = encodeLobbyRows([{ code: 'ABCDEF', element: 1, pingHint: 1, ageSec: 5, name: nameBytes('hi') }]) as Uint8Array;
    expect(decodeLobbyRows(one)?.length).toBe(1);
    expect(decodeLobbyRows(one.subarray(0, one.length - 1))).toBeUndefined();
    expect(decodeLobbyRows(new Uint8Array([...one, 0]))).toBeUndefined();
    const bad = one.slice(); bad[2] = 0x30; // '0' is not in the room-code alphabet
    expect(decodeLobbyRows(bad)).toBeUndefined();
    const long = one.slice(); long[12] = 17;
    expect(decodeLobbyRows(long)).toBeUndefined();
  });
  it('WELCOME caps bit 1 means lobby', () => {
    expect(LOBBY_CAP_BIT).toBe(2);
    expect(lobbySupported(2)).toBe(true);
    expect(lobbySupported(3)).toBe(true);
    expect(lobbySupported(1)).toBe(false);
    expect(lobbySupported(0)).toBe(false);
  });

  it('ROOM_JOIN encodes upper-cased and rejects a bad code', () => {
    const b = encodeRoomJoin('abcdef');
    expect(b?.length).toBe(7);
    expect(b?.[0]).toBe(0x22);
    expect(decodeRoomJoin(b as Uint8Array)).toBe('ABCDEF');
    expect(encodeRoomJoin('ABC')).toBeUndefined();
    expect(encodeRoomJoin('ABCDE0')).toBeUndefined();
    expect(decodeRoomJoin(Uint8Array.of(0x22, 65))).toBeUndefined();
  });
});
