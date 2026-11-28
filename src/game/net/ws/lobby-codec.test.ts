import { describe, expect, it } from 'vitest';
import { decodeLobby } from './lobby-codec';

const codeOf = (s: string): number[] => Array.from(s, (c) => c.charCodeAt(0));
const u8 = (...b: number[]): Uint8Array => Uint8Array.from(b);

describe('decodeLobby', () => {
  it('decodes welcome with big-endian session id and the resumed flag', () => {
    expect(decodeLobby(u8(0x02, 3, 0x01, 0x02, 0x03, 0x04, 1, 7, 0))).toEqual({ t: 'welcome', ver: 3, sessionId: 0x01020304, resumed: true, caps: 7 });
    expect(decodeLobby(u8(0x02, 3, 0, 0, 0, 1, 0, 0))).toBeUndefined();
    expect(decodeLobby(u8(0x02, 3, 0, 0, 0, 1, 0, 0, 0))).toMatchObject({ resumed: false });
  });

  it('decodes queue and match frames', () => {
    expect(decodeLobby(u8(0x12, 0x01, 0x2c))).toEqual({ t: 'queue', waitingSec: 300 });
    expect(decodeLobby(u8(0x30, 9, 1, 0, 0, 1, 0, 2, 0x00, 0x05, 4))).toEqual({ t: 'match', matchId: 9, slot: 1, seed: 256, inputDelay: 2, simVersion: 5, batchEvery: 4 });
  });

  it('decodes a room code and rejects a bad one', () => {
    const code = codeOf('ABC234');
    expect(decodeLobby(u8(0x21, ...code, 0x0e, 0x10))).toEqual({ t: 'room-created', code: 'ABC234', ttlSec: 3600 });
    const bad = codeOf('ABCO23'); // O is not in the alphabet
    expect(decodeLobby(u8(0x21, ...bad, 0, 1))).toBeUndefined();
  });

  it('maps room-peer 0 to joined and rejects values above 1', () => {
    expect(decodeLobby(u8(0x23, 0))).toEqual({ t: 'room-peer', joined: true });
    expect(decodeLobby(u8(0x23, 1))).toEqual({ t: 'room-peer', joined: false });
    expect(decodeLobby(u8(0x23, 2))).toBeUndefined();
  });

  it('decodes peer statuses and rejects an unknown one', () => {
    expect(decodeLobby(u8(0x44, 1, 0, 0x03, 0xe8))).toEqual({ t: 'peer', matchId: 1, status: 'disconnected', graceMs: 1000 });
    expect(decodeLobby(u8(0x44, 1, 1, 0, 0))).toMatchObject({ status: 'back' });
    expect(decodeLobby(u8(0x44, 1, 2, 0, 0))).toMatchObject({ status: 'gone' });
    expect(decodeLobby(u8(0x44, 1, 3, 0, 0))).toBeUndefined();
  });

  it('decodes result-ack and honours the view offset', () => {
    expect(decodeLobby(u8(0x51, 4, 2))).toEqual({ t: 'result-ack', matchId: 4, status: 2 });
    const buf = u8(9, 9, 0x51, 4, 2);
    expect(decodeLobby(buf.subarray(2))).toEqual({ t: 'result-ack', matchId: 4, status: 2 });
  });

  it('returns undefined for unknown types, wrong lengths and empty input', () => {
    expect(decodeLobby(u8(0x99, 0, 0))).toBeUndefined();
    expect(decodeLobby(u8(0x51, 4))).toBeUndefined();
    expect(decodeLobby(u8(0x51, 4, 2, 0))).toBeUndefined();
    expect(decodeLobby(u8())).toBeUndefined();
  });
});
